-- Verified applicants stay pending until an authorised payment review grants a programme.
begin;

alter table public.authorised_users add column self_registered boolean not null default false;
grant select(self_registered) on public.authorised_users to authenticated;

create or replace function private.current_account_role()
returns public.dli_role language sql stable security definer set search_path = '' as $$
  select au.role
  from public.authorised_users au
  where au.auth_user_id = (select auth.uid())
    and au.email = lower(coalesce((select auth.jwt()->>'email'), ''))
    and (au.status = 'active' or (au.status = 'pending' and au.self_registered and au.role = 'student'))
  limit 1
$$;

alter policy authorised_users_read_role_scoped on public.authorised_users using (
  (auth_user_id = (select auth.uid()) and role = private.current_account_role()
    and email = lower(coalesce((select auth.jwt()->>'email'), '')))
  or ((select private.current_role()) in ('owner','admin','assistant_admin')
    and role is not null and private.can_manage_dli_role(role))
);
alter policy dli_operational_controls_read on public.dli_operational_controls
  using (private.current_account_role() is not null);

-- Only the institution's intentionally published transfer instructions are public.
create function public.dli_registration_bank_details()
returns table(bank_name text, account_name text, account_number text)
language sql stable security definer set search_path = '' as $$
  select b.bank_name, b.account_name, b.account_number
  from public.private_bank_details b
  where b.id and b.is_active and b.account_number ~ '^[0-9]{10}$'
    and length(btrim(b.bank_name)) >= 2 and length(btrim(b.account_name)) >= 3
    and exists(select 1 from public.dli_operational_controls
      where setting_key = 'paid_enrolment_open' and is_enabled)
$$;
revoke all on function public.dli_registration_bank_details() from public;
grant execute on function public.dli_registration_bank_details() to anon, authenticated;

create function public.dli_registration_programmes()
returns table(programme_id uuid, programme_name text, student_monthly_ngn numeric)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, t.student_monthly_ngn
  from public.programmes p
  join public.dli_program_tutor_compensation t on t.programme_id = p.id
  where p.is_active and p.code <> 'dli-scholars-club'
    and exists(select 1 from public.dli_registration_bank_details())
    and exists(
      select 1 from public.courses c
      join public.academic_levels l on l.id = c.academic_level_id and l.is_active
      join public.subjects s on s.id = c.subject_id and s.academic_level_id = l.id and s.is_active
      where c.programme_id = p.id and c.is_active
    )
  order by p.name, p.id
$$;
revoke all on function public.dli_registration_programmes() from public;
grant execute on function public.dli_registration_programmes() to anon, authenticated;

create function public.dli_claim_student_registration()
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  learner uuid := auth.uid();
  verified_email text;
  learner_name text;
  preferred_programme text;
  claimed uuid;
begin
  if learner is null then return false; end if;
  select lower(u.email), btrim(u.raw_user_meta_data->>'full_name'),
    u.raw_user_meta_data->>'dli_programme'
  into verified_email, learner_name, preferred_programme
  from auth.users u
  where u.id = learner and u.email_confirmed_at is not null
    and u.raw_user_meta_data->>'dli_registration' = 'student';
  if verified_email is null or verified_email <> lower(coalesce(auth.jwt()->>'email',''))
    or learner_name is null or length(learner_name) not between 2 and 160 then
    return false;
  end if;
  if exists(select 1 from public.authorised_users
    where auth_user_id = learner and email = verified_email
      and self_registered and role = 'student' and status in ('pending','active')
      and permanent_delete_pending_at is null) then
    return true;
  end if;
  if preferred_programme is null or not exists(
    select 1 from public.dli_registration_programmes() p
    where p.programme_id::text = preferred_programme
  ) then
    return false;
  end if;

  -- Untrusted signup metadata supplies the displayed name and initial selection only.
  -- No signup can grant staff status, edit an existing record or unlock learning data.
  insert into public.authorised_users(email, auth_user_id, full_name, role, status, self_registered)
  values (verified_email, learner, learner_name, 'student', 'pending', true)
  on conflict do nothing
  returning id into claimed;
  if claimed is null then
    return exists(select 1 from public.authorised_users where auth_user_id = learner
      and email = verified_email and self_registered and role = 'student'
      and status in ('pending','active') and permanent_delete_pending_at is null);
  end if;

  insert into public.profiles(id, display_name) values (learner, learner_name) on conflict do nothing;
  insert into public.audit_logs(actor_id, subject_id, event_type)
  values (learner, learner, 'enrolment.student_registered');
  return true;
end
$$;
revoke all on function public.dli_claim_student_registration() from public, anon;
grant execute on function public.dli_claim_student_registration() to authenticated;

create table public.dli_programme_enrolments (
  student_id uuid not null references auth.users(id) on delete cascade,
  programme_id uuid not null references public.programmes(id) on delete cascade,
  programme_name text not null,
  request_id uuid unique references public.dli_enrollment_requests(id) on delete set null,
  enrolled_at timestamptz not null default now(),
  enrolled_by uuid references auth.users(id) on delete set null,
  source text not null check (source in ('verified_transfer','manual','existing_assignment')),
  primary key (student_id, programme_id)
);
create index dli_programme_enrolments_programme_idx on public.dli_programme_enrolments(programme_id);
create index dli_programme_enrolments_enroller_idx on public.dli_programme_enrolments(enrolled_by);
alter table public.dli_programme_enrolments enable row level security;
revoke all on public.dli_programme_enrolments from public, anon, authenticated;
grant select on public.dli_programme_enrolments to authenticated;
create policy dli_programme_enrolments_read on public.dli_programme_enrolments
  for select to authenticated using (
    (student_id = (select auth.uid()) and private.current_account_role() = 'student')
    or private.current_role() in ('owner','admin')
  );

alter table public.dli_enrollment_requests
  add column programme_name text,
  add column bank_credit_date date,
  add column bank_credit_reference text;

update public.dli_enrollment_requests r set programme_name = p.name from public.programmes p
where p.id = r.programme_id;
alter table public.dli_enrollment_requests alter column programme_name set not null;

drop index public.dli_one_active_upgrade;
create unique index dli_one_open_enrolment_per_programme
  on public.dli_enrollment_requests(student_id, programme_id)
  where status in ('awaiting_payment','submitted','approved');
create unique index dli_one_enrolment_per_bank_credit
  on public.dli_enrollment_requests(lower(bank_credit_reference))
  where bank_credit_reference is not null and status = 'approved';

-- Preserve previously approved payments and legitimate, existing academic assignments.
insert into public.dli_programme_enrolments(
  student_id, programme_id, programme_name, request_id, enrolled_at, enrolled_by, source
)
select student_id, programme_id, programme_name, id, coalesce(reviewed_at, submitted_at),
  reviewed_by, 'verified_transfer'
from public.dli_enrollment_requests where status = 'approved'
on conflict (student_id, programme_id) do nothing;

insert into public.dli_programme_enrolments(student_id, programme_id, programme_name, source)
select distinct a.student_id, p.id, p.name, 'existing_assignment'
from (
  select m.student_id, coalesce(c.programme_id, o.programme_id) as programme_id
  from public.teaching_class_members m join public.teaching_classes c on c.id = m.class_id
  left join public.course_offerings o on o.id = c.offering_id
  where m.is_active and c.class_type <> 'free_demo'
  union
  select e.student_id, o.programme_id
  from public.student_enrolments e join public.course_offerings o on o.id = e.offering_id
  where e.is_active
) a
join public.programmes p on p.id = a.programme_id
join public.dli_student_entitlements ent on ent.student_id = a.student_id
on conflict (student_id, programme_id) do nothing;

create function private.dli_has_programme_enrolment(p_student uuid, p_programme uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.dli_programme_enrolments e
    join public.programmes p on p.id = e.programme_id and p.is_active
    where e.student_id = p_student and e.programme_id = p_programme)
$$;
revoke all on function private.dli_has_programme_enrolment(uuid,uuid) from public, anon, authenticated;

create or replace function private.dli_enrolment_selection_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  requested integer;
  matched integer;
begin
  if auth.uid() is null or new.student_id is distinct from auth.uid()
    or private.current_account_role() is distinct from 'student' then
    raise exception 'Verified Student required' using errcode = '42501';
  end if;
  select p.name into new.programme_name from public.programmes p
    where p.id = new.programme_id and p.is_active and p.code <> 'dli-scholars-club';
  if new.programme_name is null or not exists(
    select 1 from public.academic_levels l where l.id = new.academic_level_id and l.is_active
  ) then
    raise exception 'Choose an active programme and level' using errcode = '23514';
  end if;
  requested := coalesce(cardinality(new.subject_ids), 0);
  if requested not between 1 and 6 or
    (select count(distinct x.id) from unnest(new.subject_ids) x(id)) <> requested then
    raise exception 'Choose one to six distinct subjects' using errcode = '23514';
  end if;
  select count(distinct c.subject_id) into matched from public.courses c
  join public.subjects s on s.id = c.subject_id and s.academic_level_id = c.academic_level_id and s.is_active
  where c.programme_id = new.programme_id and c.academic_level_id = new.academic_level_id
    and c.is_active and c.subject_id = any(new.subject_ids);
  if matched <> requested then
    raise exception 'Selected subjects must belong to the chosen programme and level' using errcode = '23514';
  end if;
  return new;
end
$$;

create or replace function private.dli_enrolment_catalogue_read()
returns table(
  programme_id uuid, programme_name text, programme_code text,
  academic_level_id uuid, academic_level_name text, level_sort_order integer,
  subject_id uuid, subject_name text
)
language sql stable security definer set search_path = '' as $$
  select distinct p.id, p.name, p.code, l.id, l.name, l.sort_order, s.id, s.name
  from public.programmes p
  join public.dli_program_tutor_compensation t on t.programme_id = p.id
  join public.courses c on c.programme_id = p.id and c.is_active
  join public.academic_levels l on l.id = c.academic_level_id and l.is_active
  join public.subjects s on s.id = c.subject_id and s.academic_level_id = l.id and s.is_active
  where p.is_active and p.code <> 'dli-scholars-club'
    and private.current_account_role() = 'student'
$$;

create or replace function private.dli_enrolment_apply_v2(
  p_plan text, p_programme uuid, p_level uuid, p_subjects uuid[]
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  learner uuid := auth.uid();
  request_id uuid;
  fee numeric;
begin
  if learner is null or private.current_account_role() is distinct from 'student' then
    raise exception 'Verified Student required' using errcode = '42501';
  end if;
  perform 1 from public.authorised_users where auth_user_id = learner for update;
  if p_plan is distinct from 'dli_online_comprehensive' then
    raise exception 'Choose a current programme' using errcode = '23514';
  end if;
  if private.dli_has_programme_enrolment(learner, p_programme) or exists(
    select 1 from public.dli_enrollment_requests
    where student_id = learner and programme_id = p_programme
      and status in ('awaiting_payment','submitted','approved','rejected')
  ) then
    raise exception 'There is already an application or enrolment for this programme' using errcode = '23505';
  end if;
  select t.student_monthly_ngn into fee from public.dli_program_tutor_compensation t
  join public.programmes p on p.id = t.programme_id and p.is_active and p.code <> 'dli-scholars-club'
  where t.programme_id = p_programme;
  if fee is null then
    raise exception 'The programme fee is unavailable' using errcode = '23514';
  end if;

  insert into public.dli_enrollment_requests(
    student_id, plan_code, programme_id, academic_level_id, subject_ids, amount_ngn
  ) values (learner, p_plan, p_programme, p_level, p_subjects, fee)
  returning id into request_id;
  insert into public.audit_logs(actor_id, subject_id, event_type, details)
  values (learner, learner, 'enrolment.requested',
    jsonb_build_object('request_id',request_id,'programme_id',p_programme,'academic_level_id',p_level));
  return request_id;
end
$$;

create or replace function private.dli_enrollment_review(
  p_id uuid, p_decision text, p_note text, p_credit_date date, p_reference text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  r public.dli_enrollment_requests%rowtype;
  a public.authorised_users%rowtype;
  learner uuid;
  credit_reference text := btrim(coalesce(p_reference, ''));
begin
  if auth.uid() is null or coalesce(private.current_role() in ('owner','admin'), false) = false then
    raise exception 'Authorised Finance administration required' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('approved','rejected')
    or length(coalesce(p_note,'')) > 500 then
    raise exception 'Invalid decision or review note' using errcode = '23514';
  end if;

  select student_id into learner from public.dli_enrollment_requests where id = p_id;
  select * into a from public.authorised_users where auth_user_id = learner for update;
  if not found or a.role is distinct from 'student' or a.permanent_delete_pending_at is not null
    or not (a.status = 'active' or (a.status = 'pending' and a.self_registered))
    or not exists(select 1 from auth.users u where u.id = learner
      and lower(u.email) = a.email and u.email_confirmed_at is not null) then
    raise exception 'Verified eligible Student required' using errcode = '23514';
  end if;
  select * into r from public.dli_enrollment_requests where id = p_id for update;
  if not found or r.status <> 'submitted' or not exists(
    select 1 from public.dli_enrollment_proofs where request_id = r.id
  ) then
    raise exception 'An uploaded receipt awaiting review is required' using errcode = '23514';
  end if;

  if p_decision = 'approved' then
    if p_credit_date is null or p_credit_date > (timezone('Africa/Lagos', now()))::date
      or length(credit_reference) not between 6 and 120 then
      raise exception 'Verify the actual bank credit date and reference before approval' using errcode = '23514';
    end if;
    if not exists(select 1 from public.programmes where id = r.programme_id and is_active) then
      raise exception 'The programme is inactive' using errcode = '23514';
    end if;
    insert into public.dli_programme_enrolments(student_id,programme_id,programme_name,request_id,enrolled_by,source)
    values (learner,r.programme_id,r.programme_name,r.id,auth.uid(),'verified_transfer');
    insert into public.dli_student_entitlements(student_id,paid_since,approved_by)
      values (learner,now(),auth.uid()) on conflict (student_id) do nothing;
    if a.status = 'pending' then
      update public.authorised_users set status = 'active' where id = a.id;
    end if;
  end if;
  update public.dli_enrollment_requests set status = p_decision, reviewed_at = now(),
    reviewed_by = auth.uid(), review_note = coalesce(p_note,''),
    bank_credit_date = case when p_decision = 'approved' then p_credit_date end,
    bank_credit_reference = case when p_decision = 'approved' then credit_reference end
  where id = p_id;
  insert into public.audit_logs(actor_id, subject_id, event_type, details)
  values (auth.uid(),learner,'enrolment.'||p_decision,
    jsonb_build_object('request_id',p_id,'programme_id',r.programme_id,
      'credit_verified_on',case when p_decision = 'approved' then p_credit_date end));
  return true;
end
$$;

-- Owners and Admins can record an offline enrolment for an existing or newly invited student.
create function public.dli_admin_enrol_student(p_registry uuid, p_programme uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  a public.authorised_users%rowtype;
  p public.programmes%rowtype;
begin
  if auth.uid() is null or coalesce(private.current_role() in ('owner','admin'), false) = false then
    raise exception 'Owner or Admin required' using errcode = '42501';
  end if;
  select * into a from public.authorised_users where id = p_registry for update;
  if not found or a.role is distinct from 'student' or a.auth_user_id is null
    or a.permanent_delete_pending_at is not null
    or not (a.status = 'active' or (a.status = 'pending' and a.self_registered))
    or not exists(select 1 from auth.users u where u.id = a.auth_user_id and lower(u.email) = a.email
      and (u.email_confirmed_at is not null or (a.created_by is not null and not a.self_registered))) then
    raise exception 'An eligible Student registration is required' using errcode = '23514';
  end if;
  select * into p from public.programmes where id = p_programme and is_active and code <> 'dli-scholars-club';
  if not found then
    raise exception 'Select an active programme' using errcode = '23514';
  end if;
  if exists(select 1 from public.dli_enrollment_requests
    where student_id = a.auth_user_id and programme_id = p_programme
      and status in ('awaiting_payment','submitted','rejected')) then
    raise exception 'Review the existing bank-transfer request first' using errcode = '23514';
  end if;

  insert into public.dli_programme_enrolments(student_id,programme_id,programme_name,enrolled_by,source)
  values (a.auth_user_id,p.id,p.name,auth.uid(),'manual')
  on conflict (student_id,programme_id) do nothing;
  if found then
    insert into public.audit_logs(actor_id,subject_id,event_type,details)
    values (auth.uid(),a.auth_user_id,'enrolment.manual_programme_assigned',
      jsonb_build_object('programme_id',p.id));
  end if;
  insert into public.dli_student_entitlements(student_id,paid_since,approved_by)
    values (a.auth_user_id,now(),auth.uid()) on conflict (student_id) do nothing;
  if a.status = 'pending' then
    update public.authorised_users set status = 'active' where id = a.id;
  end if;
  return true;
end
$$;
revoke all on function public.dli_admin_enrol_student(uuid,uuid) from public, anon;
grant execute on function public.dli_admin_enrol_student(uuid,uuid) to authenticated;

-- Academic roster builders need enrollment eligibility only, without payment records.
create function public.dli_class_programme_students()
returns table(student_id uuid, programme_id uuid)
language sql stable security definer set search_path = '' as $$
  select e.student_id, e.programme_id
  from public.dli_programme_enrolments e
  join public.dli_student_entitlements t on t.student_id = e.student_id
  join public.authorised_users a on a.auth_user_id = e.student_id
    and a.role = 'student' and a.status = 'active'
  join public.programmes p on p.id = e.programme_id and p.is_active
  where auth.uid() is not null and private.current_role() in ('owner','admin','assistant_admin')
$$;
revoke all on function public.dli_class_programme_students() from public, anon;
grant execute on function public.dli_class_programme_students() to authenticated;

create or replace function private.dli_is_class_member(p_class uuid,p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(
    select 1 from public.teaching_class_members m
    join public.teaching_classes c on c.id = m.class_id
    left join public.course_offerings o on o.id = c.offering_id
    where m.class_id = p_class and m.student_id = p_user and m.is_active
      and m.class_is_published and c.class_type <> 'free_demo'
      and private.dli_has_programme_enrolment(p_user, coalesce(c.programme_id, o.programme_id))
  )
$$;

create function private.dli_require_enrolled_programme_for_assignment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  programme uuid;
begin
  if not new.is_active then return new; end if;
  if tg_table_name = 'teaching_class_members' then
    select coalesce(c.programme_id,o.programme_id) into programme from public.teaching_classes c
    left join public.course_offerings o on o.id = c.offering_id where c.id = new.class_id;
  else
    select o.programme_id into programme from public.course_offerings o where o.id = new.offering_id;
  end if;
  if not private.dli_has_programme_enrolment(new.student_id, programme) then
    raise exception 'Enrol this student in the programme before assigning their classes' using errcode = '23514';
  end if;
  return new;
end
$$;
revoke all on function private.dli_require_enrolled_programme_for_assignment() from public, anon, authenticated;
create trigger dli_membership_requires_programme
  before insert or update of student_id,class_id,is_active on public.teaching_class_members
  for each row execute function private.dli_require_enrolled_programme_for_assignment();
create trigger dli_offering_enrolment_requires_programme
  before insert or update of student_id,offering_id,is_active on public.student_enrolments
  for each row execute function private.dli_require_enrolled_programme_for_assignment();

alter publication supabase_realtime add table public.dli_programme_enrolments;

-- The receipt stays private; Storage must be allowed to look up its metadata for downloads.
alter policy upgrade_proof_get on storage.objects using (
  bucket_id = 'dli-enrolment-proofs'
  and storage.allow_any_operation(array['object.get_authenticated','object.get_authenticated_info'])
  and exists(select 1 from public.dli_enrollment_proofs p where p.object_path = name
    and ((p.student_id = auth.uid() and private.current_account_role() = 'student')
      or private.current_role() in ('owner','admin')))
);

-- Every class and offering read still requires its original roster assignment.
-- The programme grant is an additional scope, so one approval cannot open another programme.
CREATE OR REPLACE FUNCTION private.can_read_dli_offering(p_offering_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select auth.uid() is not null and exists(
  select 1 from public.course_offerings o
  join public.courses c on c.id=o.course_id and c.is_active
  join public.cohorts h on h.id=o.cohort_id and h.is_active
  join public.programmes p on p.id=o.programme_id and p.is_active
  join public.academic_levels l on l.id=o.academic_level_id and l.is_active
  join public.subjects s on s.id=c.subject_id and s.is_active
  where o.id=p_offering_id and o.is_active and p.code<>'dli-scholars-club'
    and h.programme_id=o.programme_id and h.academic_level_id=o.academic_level_id
    and c.programme_id=o.programme_id and c.academic_level_id=o.academic_level_id
    and (
      private.current_role() in('owner'::public.dli_role,'admin'::public.dli_role,'assistant_admin'::public.dli_role)
      or (private.current_role()='tutor'::public.dli_role and exists(
        select 1 from public.tutor_assignments a where a.offering_id=o.id and a.tutor_id=auth.uid() and a.is_active
          and (not exists(select 1 from public.teaching_classes tc where tc.offering_id=o.id)
            or exists(select 1 from public.teaching_classes tc where tc.offering_id=o.id and tc.state='published'
              and (tc.tutor_id=auth.uid() or private.dli_is_active_co_tutor(tc.id,auth.uid()))))))
      or (private.current_role()='student'::public.dli_role and private.dli_is_paid(auth.uid())
        and private.dli_has_programme_enrolment(auth.uid(),o.programme_id)
        and exists(select 1 from public.student_enrolments e where e.offering_id=o.id
          and e.student_id=auth.uid() and e.is_active)
        and (not exists(select 1 from public.teaching_classes tc where tc.offering_id=o.id)
          or exists(select 1 from public.teaching_classes tc
            where tc.offering_id=o.id and tc.state='published'
              and private.dli_is_class_member(tc.id,auth.uid()))))
    )
 );
$function$;

CREATE OR REPLACE FUNCTION private.can_edit_dli_offering(p_offering_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select auth.uid() is not null and exists(
  select 1 from public.course_offerings o
  join public.courses c on c.id=o.course_id and c.is_active
  join public.cohorts h on h.id=o.cohort_id and h.is_active
  join public.programmes p on p.id=o.programme_id and p.is_active
  join public.academic_levels l on l.id=o.academic_level_id and l.is_active
  join public.subjects s on s.id=c.subject_id and s.is_active
  where o.id=p_offering_id and o.is_active and p.code<>'dli-scholars-club'
    and h.programme_id=o.programme_id and h.academic_level_id=o.academic_level_id
    and c.programme_id=o.programme_id and c.academic_level_id=o.academic_level_id
    and (private.current_role() in('owner'::public.dli_role,'admin'::public.dli_role,'assistant_admin'::public.dli_role)
      or (private.current_role()='tutor'::public.dli_role and exists(
        select 1 from public.tutor_assignments a where a.offering_id=o.id and a.tutor_id=auth.uid() and a.is_active
          and (not exists(select 1 from public.teaching_classes tc where tc.offering_id=o.id)
            or exists(select 1 from public.teaching_classes tc where tc.offering_id=o.id and tc.state<>'archived'
              and (tc.tutor_id=auth.uid() or private.dli_is_active_co_tutor(tc.id,auth.uid())))))))
 );
$function$;

CREATE OR REPLACE FUNCTION private.can_read_class_drive_folder(p_class_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select case
  when private.current_role() in('owner'::public.dli_role,'admin'::public.dli_role,'assistant_admin'::public.dli_role)
    then exists(select 1 from public.teaching_classes c where c.id=p_class_id)
  else exists(select 1 from public.teaching_classes c where c.id=p_class_id
    and c.state='published' and c.class_type<>'free_demo' and (
      (private.current_role()='tutor'::public.dli_role and
        (c.tutor_id=auth.uid() or exists(select 1 from public.dli_class_co_tutors ct
          where ct.class_id=c.id and ct.tutor_id=auth.uid() and ct.is_active)))
      or (private.current_role()='student'::public.dli_role and private.dli_is_paid(auth.uid())
        and private.dli_is_class_member(c.id,auth.uid()))
    ))
 end;
$function$;

alter policy student_enrolment_read_scoped on public.student_enrolments using (
  private.current_role() in ('owner','admin','assistant_admin','academic_coordinator')
  or (private.current_role() = 'student' and student_id = auth.uid()
    and private.can_read_dli_offering(offering_id))
  or (is_active and private.current_role() = 'tutor' and exists(
    select 1 from public.tutor_assignments t where t.offering_id = student_enrolments.offering_id
      and t.tutor_id = auth.uid() and t.is_active))
);

-- Custom programmes can create real classes after setting up their catalogue.
CREATE OR REPLACE FUNCTION private.guard_teaching_class()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare tn text; sn text;
begin
 if not coalesce(private.current_role() in ('admin','assistant_admin'), false)
 then raise exception 'Not authorised to manage classes' using errcode='42501';end if;
 perform pg_catalog.pg_advisory_xact_lock(825101);
 if new.class_start_date is null or new.programme_id is null then
  raise exception 'Choose a class start date and programme' using errcode='23514';end if;
 if (new.class_type='free_demo' and new.billing_mode<>'free')
  or (new.class_type<>'free_demo' and new.billing_mode<>'manual_transfer')
  or not exists(select 1 from public.programmes p where p.id=new.programme_id and p.is_active
   and p.code<>'dli-scholars-club') then
   raise exception 'Choose an active learning programme'
   using errcode='23514';
 end if;
 if exists(select 1 from public.teaching_classes same_group
  where same_group.class_group_id=new.class_group_id and same_group.id is distinct from new.id
   and (same_group.class_type<>new.class_type or same_group.programme_id is distinct from new.programme_id
   or same_group.class_start_date is distinct from new.class_start_date)) then
   raise exception 'A group must use one programme, class type and agreed start date' using errcode='23514';
 end if;
 if new.class_type='private_1_to_1' and (select count(*) from public.teaching_class_members m
   where m.class_id=new.id and m.is_active)>1 then
  raise exception 'A private class can contain only one active student' using errcode='23514';end if;
 if new.class_type='group_5_science' and (select count(*) from public.teaching_class_members m
   where m.class_id=new.id and m.is_active)>5
 or new.class_type='group_10' and (select count(*) from public.teaching_class_members m
   where m.class_id=new.id and m.is_active)>10 then
  raise exception 'Group membership exceeds the class tier' using errcode='23514';end if;
 -- Archiving must remain possible even if a previous tutor/subject is inactive.
 if tg_op='UPDATE' and old.state='archived' and new.state<>'archived' then
  raise exception 'Archived classes cannot be reopened' using errcode='23514';
 end if;
 if tg_op='UPDATE' and new.state='archived' then
  if new.subject_id is distinct from old.subject_id or new.tutor_id is distinct from old.tutor_id
    or new.weekday is distinct from old.weekday or new.starts_at is distinct from old.starts_at
    or new.ends_at is distinct from old.ends_at or new.meeting_url is distinct from old.meeting_url
    or new.billing_mode is distinct from old.billing_mode then
    raise exception 'Archive class separately from changing its details' using errcode='23514';
  end if;
  new.updated_at=now();
  return new;
 end if;
 select full_name into tn from public.authorised_users
  where auth_user_id=new.tutor_id and role='tutor'::public.dli_role and status='active'::public.dli_account_status;
 select name into sn from public.subjects where id=new.subject_id and is_active;
 if tn is null or sn is null then raise exception 'Select an active Tutor and Subject' using errcode='23514';end if;
 new.tutor_name=tn;new.subject_name=sn;
 if tg_op='INSERT' then
  new.state:='draft';
 else
  if old.state='archived' and new.state<>'archived' then
    raise exception 'Archived classes cannot be reopened; create a new class' using errcode='23514';
  end if;
 end if;
 if new.state='published' then
  if new.class_type<>'free_demo' and not exists(select 1 from public.teaching_class_members m where m.class_id=new.id and m.is_active) then
   raise exception 'Select at least one Student before publishing' using errcode='23514';
  end if;
  if new.billing_mode='manual_transfer' and exists(
   select 1 from public.teaching_class_members m where m.class_id=new.id and m.is_active
   and not private.dli_is_paid(m.student_id)) then
   raise exception 'Paid enrolment approval is required for every assigned student' using errcode='23514';
  end if;
  if exists(select 1 from public.teaching_classes x
    where x.id<>new.id and x.state='published' and x.weekday=new.weekday
      and x.starts_at<new.ends_at and x.ends_at>new.starts_at
      and (x.tutor_id=new.tutor_id or exists(
        select 1 from public.teaching_class_members ours
        join public.teaching_class_members theirs
          on ours.student_id=theirs.student_id and theirs.class_id=x.id
        where ours.class_id=new.id and ours.is_active and theirs.is_active))) then
     raise exception 'A Tutor or Student is already booked for this time' using errcode='23505';
  end if;
 end if;
 new.updated_at=now();
 return new;
end $function$;

CREATE OR REPLACE FUNCTION public.dli_save_teaching_group(p_group_id uuid, p_programme_id uuid, p_level_id uuid, p_class_type text, p_start_date date, p_group_name text, p_meeting_url text, p_students uuid[], p_lessons jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  v_group uuid := coalesce(p_group_id,gen_random_uuid());
  v_count integer;
  v_existing integer;
  v_student uuid;
  v_row record;
  v_id uuid;
  v_subjects uuid[] := '{}'::uuid[];
BEGIN
  IF auth.uid() IS NULL OR NOT coalesce(private.current_role() IN ('admin','assistant_admin'), false) THEN
    RAISE EXCEPTION 'Only authorised Admin or Assistant Admin may manage classes'
      USING errcode='42501';
  END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(825101);

  IF p_group_id IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM public.teaching_classes WHERE class_group_id=p_group_id
      AND state<>'archived'
  ) THEN RAISE EXCEPTION 'Class group does not exist' USING errcode='23514'; END IF;

  IF p_class_type NOT IN ('free_demo','group_5_science','group_10','private_1_to_1')
    OR p_class_type IS NULL OR p_start_date IS NULL OR p_programme_id IS NULL
    OR p_level_id IS NULL
    OR length(btrim(coalesce(p_group_name,''))) NOT BETWEEN 2 AND 120
    OR length(coalesce(p_meeting_url,''))>2048
    OR coalesce(p_meeting_url,'') !~
      '^https://meet[.]google[.]com/[a-z]{3}-[a-z]{4}-[a-z]{3}([/?#][A-Za-z0-9_=&%-]*)?$'
    OR p_students IS NULL OR array_position(p_students,null::uuid) IS NOT NULL
    OR p_lessons IS NULL OR jsonb_typeof(p_lessons)<>'array'
  THEN RAISE EXCEPTION 'Complete class type, start date, name, Meet link and subject schedule'
       USING errcode='23514'; END IF;

  IF jsonb_array_length(p_lessons) NOT BETWEEN 1 AND 15 THEN
    RAISE EXCEPTION 'Select between one and fifteen subjects' USING errcode='23514';
  END IF;
  SELECT count(distinct v.student_id) INTO v_count
  FROM unnest(p_students) AS v(student_id);
  IF v_count<>cardinality(p_students)
     OR (p_class_type='private_1_to_1' AND v_count>1)
     OR (p_class_type='group_5_science' AND v_count>5)
     OR (p_class_type='group_10' AND v_count>10)
  THEN RAISE EXCEPTION 'The selected students exceed the class capacity or contain duplicates'
       USING errcode='23514'; END IF;

  IF NOT EXISTS(
    SELECT 1 FROM public.programmes p
    WHERE p.id=p_programme_id AND p.is_active AND p.code<>'dli-scholars-club'
  ) OR NOT EXISTS(
    SELECT 1 FROM public.academic_levels l WHERE l.id=p_level_id AND l.is_active
  ) THEN
    RAISE EXCEPTION 'Choose an approved programme and academic level' USING errcode='23514';
  END IF;

  IF (SELECT count(*) FROM public.authorised_users a
      WHERE a.auth_user_id=ANY(p_students) AND a.role='student'::public.dli_role
        AND a.status='active'::public.dli_account_status)<>v_count
    OR (p_class_type<>'free_demo' AND EXISTS(
      SELECT 1 FROM unnest(p_students) AS v(student_id)
      WHERE NOT EXISTS(
        SELECT 1 FROM public.dli_class_programme_students() e
        WHERE e.student_id = v.student_id AND e.programme_id = p_programme_id
      )
    ))
  THEN RAISE EXCEPTION 'Enrol every student in this programme before assigning a class'
    USING errcode='23514'; END IF;

  IF p_group_id IS NOT NULL AND EXISTS(
    SELECT 1 FROM public.teaching_classes c
    WHERE c.class_group_id=v_group AND c.state<>'archived' AND
      (c.state<>'draft' OR c.offering_id IS NOT NULL
       OR c.programme_id IS DISTINCT FROM p_programme_id
       OR c.class_type IS DISTINCT FROM p_class_type
       OR c.class_start_date IS DISTINCT FROM p_start_date)
  ) THEN RAISE EXCEPTION 'Only unlinked drafts may be edited; programme, class type and start date must remain unchanged'
      USING errcode='23514'; END IF;

  FOR v_row IN
    SELECT row_number() OVER() AS ordinal, x.*
    FROM jsonb_to_recordset(p_lessons)
      AS x(subject_id uuid,tutor_id uuid,weekday integer,starts_at time,ends_at time)
  LOOP
    IF v_row.subject_id IS NULL OR v_row.tutor_id IS NULL
      OR v_row.weekday NOT BETWEEN 0 AND 6 OR v_row.weekday IS NULL
      OR v_row.starts_at IS NULL OR v_row.ends_at IS NULL
      OR v_row.starts_at>=v_row.ends_at
      OR v_row.subject_id=ANY(v_subjects)
    THEN RAISE EXCEPTION 'Each subject needs a distinct subject, tutor and valid day/time'
      USING errcode='23514'; END IF;

    IF NOT EXISTS(
      SELECT 1 FROM public.courses c
      JOIN public.subjects s ON s.id=c.subject_id AND s.is_active
      WHERE c.programme_id=p_programme_id AND c.academic_level_id=p_level_id
        AND c.subject_id=v_row.subject_id AND c.is_active
        AND s.academic_level_id=p_level_id
    ) OR NOT EXISTS(
      SELECT 1 FROM public.authorised_users t WHERE t.auth_user_id=v_row.tutor_id
        AND t.role='tutor'::public.dli_role
        AND t.status='active'::public.dli_account_status
    ) THEN
      RAISE EXCEPTION 'Choose a subject offered to this level and an active Tutor'
        USING errcode='23514';
    END IF;
    v_subjects := array_append(v_subjects,v_row.subject_id);
  END LOOP;

  IF EXISTS(
    WITH timetable AS (
      SELECT row_number() OVER() AS row_n, x.*
      FROM jsonb_to_recordset(p_lessons)
        AS x(subject_id uuid,tutor_id uuid,weekday integer,starts_at time,ends_at time)
    )
    SELECT 1 FROM timetable a
    JOIN timetable b ON a.row_n<b.row_n AND a.weekday=b.weekday
      AND a.starts_at<b.ends_at AND a.ends_at>b.starts_at
  ) THEN RAISE EXCEPTION 'Subjects in the same group cannot overlap in time'
      USING errcode='23514'; END IF;

  -- An archived subject is history. It is never resurrected.
  UPDATE public.teaching_classes
  SET state='archived'
  WHERE class_group_id=v_group AND state='draft' AND NOT(subject_id=ANY(v_subjects));

  FOR v_row IN
    SELECT x.* FROM jsonb_to_recordset(p_lessons)
      AS x(subject_id uuid,tutor_id uuid,weekday integer,starts_at time,ends_at time)
  LOOP
    v_id := NULL;
    SELECT id INTO v_id FROM public.teaching_classes
    WHERE class_group_id=v_group AND subject_id=v_row.subject_id AND state='draft'
    FOR UPDATE;

    IF v_id IS NULL THEN
      INSERT INTO public.teaching_classes(
        programme_id,subject_id,tutor_id,class_type,class_start_date,
        class_group_id,class_group_name,weekday,starts_at,ends_at,meeting_url,
        billing_mode,state
      ) VALUES (
        p_programme_id,v_row.subject_id,v_row.tutor_id,p_class_type,p_start_date,
        v_group,btrim(p_group_name),v_row.weekday,v_row.starts_at,v_row.ends_at,
        p_meeting_url,CASE WHEN p_class_type='free_demo' THEN 'free' ELSE 'manual_transfer' END,'draft'
      ) RETURNING id INTO v_id;
    ELSE
      UPDATE public.teaching_classes SET
        tutor_id=v_row.tutor_id,weekday=v_row.weekday,
        starts_at=v_row.starts_at,ends_at=v_row.ends_at,
        class_group_name=btrim(p_group_name),meeting_url=p_meeting_url
      WHERE id=v_id AND state='draft';
    END IF;
  END LOOP;

  -- Apply the ONE roster to each subject in this class. All member updates
  -- and deferred group checks are part of this same PostgreSQL transaction.
  FOR v_id IN
    SELECT id FROM public.teaching_classes
    WHERE class_group_id=v_group AND state='draft'
  LOOP
    UPDATE public.teaching_class_members SET is_active=false
      WHERE class_id=v_id AND is_active AND NOT(student_id=ANY(p_students));
    FOREACH v_student IN ARRAY p_students LOOP
      IF EXISTS(SELECT 1 FROM public.teaching_class_members
                WHERE class_id=v_id AND student_id=v_student) THEN
        UPDATE public.teaching_class_members SET is_active=true
          WHERE class_id=v_id AND student_id=v_student AND NOT is_active;
      ELSE
        INSERT INTO public.teaching_class_members(class_id,student_id)
          VALUES(v_id,v_student);
      END IF;
    END LOOP;
  END LOOP;

  IF (SELECT count(*) FROM public.teaching_classes
      WHERE class_group_id=v_group AND state='draft')<>jsonb_array_length(p_lessons) THEN
    RAISE EXCEPTION 'Class subject count mismatch; all changes rolled back'
      USING errcode='23514';
  END IF;
  RETURN v_group;
END $function$;

create function private.dli_guard_class_programme_move()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  target_programme uuid := new.programme_id;
begin
  if new.programme_id is not distinct from old.programme_id
    and new.offering_id is not distinct from old.offering_id then
    return new;
  end if;
  if target_programme is null then
    select o.programme_id into target_programme from public.course_offerings o where o.id = new.offering_id;
  end if;
  if exists(select 1 from public.teaching_class_members m where m.class_id = new.id and m.is_active
    and not private.dli_has_programme_enrolment(m.student_id,target_programme)) then
    raise exception 'The active students must be enrolled in the destination programme' using errcode = '23514';
  end if;
  return new;
end
$$;
revoke all on function private.dli_guard_class_programme_move() from public, anon, authenticated;
create trigger dli_check_programme_before_move
  before update of programme_id,offering_id on public.teaching_classes
  for each row execute function private.dli_guard_class_programme_move();

CREATE OR REPLACE FUNCTION private.dli_feedback_class_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if new.class_id is null then return new;end if;
 if private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role,
  'assistant_admin'::public.dli_role,'academic_coordinator'::public.dli_role) then return new;end if;
 if private.current_role()='student'::public.dli_role and private.dli_is_class_member(new.class_id,auth.uid()) then return new;end if;
 if private.current_role()='tutor'::public.dli_role and exists(
  select 1 from public.teaching_classes c
  where c.id=new.class_id and c.tutor_id=auth.uid()) then return new;end if;
 raise exception 'You cannot link a report to another member’s class' using errcode='42501';
end $function$;

CREATE OR REPLACE FUNCTION private.can_view_dli_contact(target uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select case
 when private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role,'assistant_admin'::public.dli_role) then true
 when target=auth.uid() and private.current_role() in ('student'::public.dli_role,'tutor'::public.dli_role) then true
 when private.current_role() in ('student'::public.dli_role,'tutor'::public.dli_role) then exists(
  select 1 from public.teaching_classes c
  join public.teaching_class_members m on m.class_id=c.id
  where c.state='published' and private.dli_is_class_member(c.id,m.student_id)
  and (
    (auth.uid()=m.student_id and target=c.tutor_id
     and private.current_role()='student'::public.dli_role
     and exists(select 1 from public.dli_contact_cards a where a.user_id=m.student_id
       and a.student_messaging_approved))
    or (auth.uid()=c.tutor_id and target=m.student_id
        and private.current_role()='tutor'::public.dli_role)
  )
 )
 else false end;
$function$;

CREATE OR REPLACE FUNCTION private.can_access_dli_chat(c_id uuid, s_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select
  (private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role,'assistant_admin'::public.dli_role)
   and exists(select 1 from public.teaching_class_members m where m.class_id=c_id and m.student_id=s_id))
  or exists(
   select 1 from public.teaching_classes c join public.teaching_class_members m on m.class_id=c.id
   where c.id=c_id and m.student_id=s_id and c.state='published'
     and private.dli_is_class_member(c.id,s_id)
     and exists(select 1 from public.dli_contact_cards card
       where card.user_id=s_id and card.member_role='student'::public.dli_role
         and card.student_messaging_approved)
     and (
       (private.current_role()='student'::public.dli_role and auth.uid()=s_id)
       or (private.current_role()='tutor'::public.dli_role and auth.uid()=c.tutor_id)
     ));
$function$;

CREATE OR REPLACE FUNCTION private.dli_chat_class_profiles_impl()
 RETURNS TABLE(user_id uuid, full_name text, member_role text, subjects text[])
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 SELECT target.auth_user_id,COALESCE(NULLIF(p.personal_name,''),target.full_name),
        target.role::text,
        ARRAY(
          SELECT DISTINCT c.subject_name
          FROM public.teaching_class_members m
          JOIN public.teaching_classes c ON c.id=m.class_id
          WHERE c.state='published' AND private.dli_is_class_member(c.id,m.student_id)
            AND (
              (private.current_role()='tutor'::public.dli_role
                AND (c.tutor_id=auth.uid() OR private.dli_is_active_co_tutor(c.id,auth.uid())) AND m.student_id=target.auth_user_id)
              OR
              (private.current_role()='student'::public.dli_role
                AND m.student_id=auth.uid() AND (c.tutor_id=target.auth_user_id OR private.dli_is_active_co_tutor(c.id,target.auth_user_id)))
            )
          ORDER BY c.subject_name
        )
 FROM public.authorised_users target
 LEFT JOIN public.dli_member_profiles p ON p.user_id=target.auth_user_id
 WHERE target.status='active'::public.dli_account_status
   AND target.auth_user_id<>auth.uid()
   AND (
     (private.current_role()='tutor'::public.dli_role AND target.role='student'::public.dli_role)
     OR (private.current_role()='student'::public.dli_role AND target.role='tutor'::public.dli_role)
   )
   AND private.dli_chat_profile_allowed(target.auth_user_id)
 ORDER BY 2
 LIMIT 250;
$function$;

CREATE OR REPLACE FUNCTION private.dli_chat_profile_allowed(p_target uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 SELECT EXISTS (
   SELECT 1
   FROM public.authorised_users viewer
   JOIN public.authorised_users target ON target.auth_user_id=p_target
   WHERE viewer.auth_user_id=auth.uid()
     AND viewer.status='active'::public.dli_account_status
     AND target.status='active'::public.dli_account_status
     AND viewer.role IS NOT NULL AND target.role IS NOT NULL
     AND (
       viewer.auth_user_id=target.auth_user_id
       OR viewer.role IN ('owner'::public.dli_role,'admin'::public.dli_role)
       OR (viewer.role='assistant_admin'::public.dli_role
           AND target.role NOT IN ('owner'::public.dli_role,'admin'::public.dli_role))
       OR (viewer.role='tutor'::public.dli_role
           AND target.role='student'::public.dli_role
           AND EXISTS (
             SELECT 1 FROM public.teaching_class_members m
             JOIN public.teaching_classes cl ON cl.id=m.class_id
             WHERE m.student_id=target.auth_user_id
               AND (cl.tutor_id=viewer.auth_user_id OR private.dli_is_active_co_tutor(cl.id,viewer.auth_user_id))
               AND m.tutor_id=cl.tutor_id
               AND private.dli_is_class_member(cl.id,m.student_id)
               AND cl.state='published'
           ))
       OR (viewer.role='student'::public.dli_role
           AND target.role='tutor'::public.dli_role
           AND EXISTS (
             SELECT 1 FROM public.teaching_class_members m
             JOIN public.teaching_classes cl ON cl.id=m.class_id
             WHERE m.student_id=viewer.auth_user_id
               AND (cl.tutor_id=target.auth_user_id OR private.dli_is_active_co_tutor(cl.id,target.auth_user_id))
               AND m.tutor_id=cl.tutor_id
               AND private.dli_is_class_member(cl.id,m.student_id)
               AND cl.state='published'
           ))
     )
 )
$function$;

CREATE OR REPLACE FUNCTION private.dli_chat_profile_preview_impl(p_target uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  viewer_role public.dli_role;
  target_role public.dli_role;
  person public.authorised_users%ROWTYPE;
  personal public.dli_member_profiles%ROWTYPE;
  extra public.dli_role_profiles%ROWTYPE;
  taught_subjects text[] := '{}'::text[];
  result jsonb;
  full_access boolean;
BEGIN
  IF auth.uid() IS NULL OR NOT private.dli_chat_profile_allowed(p_target) THEN
    RAISE EXCEPTION 'Profile access not permitted' USING errcode='42501';
  END IF;

  SELECT v.role INTO viewer_role FROM public.authorised_users v
    WHERE v.auth_user_id=auth.uid() AND v.status='active'::public.dli_account_status;
  SELECT * INTO person FROM public.authorised_users p
    WHERE p.auth_user_id=p_target AND p.status='active'::public.dli_account_status;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile access not permitted' USING errcode='42501';
  END IF;
  target_role:=person.role;
  SELECT * INTO personal FROM public.dli_member_profiles p WHERE p.user_id=p_target;
  SELECT * INTO extra FROM public.dli_role_profiles p WHERE p.user_id=p_target;

  IF viewer_role='tutor'::public.dli_role AND target_role='student'::public.dli_role THEN
    SELECT COALESCE(array_agg(DISTINCT cl.subject_name ORDER BY cl.subject_name),'{}'::text[])
    INTO taught_subjects FROM public.teaching_class_members m
    JOIN public.teaching_classes cl ON cl.id=m.class_id
    WHERE m.student_id=p_target AND (cl.tutor_id=auth.uid() OR private.dli_is_active_co_tutor(cl.id,auth.uid()))
      AND m.tutor_id=cl.tutor_id AND private.dli_is_class_member(cl.id,m.student_id)
      AND m.class_is_published AND cl.state='published';
  ELSIF viewer_role='student'::public.dli_role AND target_role='tutor'::public.dli_role THEN
    SELECT COALESCE(array_agg(DISTINCT cl.subject_name ORDER BY cl.subject_name),'{}'::text[])
    INTO taught_subjects FROM public.teaching_class_members m
    JOIN public.teaching_classes cl ON cl.id=m.class_id
    WHERE m.student_id=auth.uid() AND (cl.tutor_id=p_target OR private.dli_is_active_co_tutor(cl.id,p_target))
      AND m.tutor_id=cl.tutor_id AND private.dli_is_class_member(cl.id,m.student_id)
      AND m.class_is_published AND cl.state='published';
  ELSIF target_role='tutor'::public.dli_role THEN
    SELECT COALESCE(array_agg(DISTINCT cl.subject_name ORDER BY cl.subject_name),'{}'::text[])
    INTO taught_subjects FROM public.teaching_classes cl
    WHERE (cl.tutor_id=p_target OR private.dli_is_active_co_tutor(cl.id,p_target)) AND cl.state='published';
  ELSIF target_role='student'::public.dli_role THEN
    SELECT COALESCE(array_agg(DISTINCT cl.subject_name ORDER BY cl.subject_name),'{}'::text[])
    INTO taught_subjects FROM public.teaching_class_members m
    JOIN public.teaching_classes cl ON cl.id=m.class_id
    WHERE m.student_id=p_target AND private.dli_is_class_member(cl.id,m.student_id)
      AND m.class_is_published AND cl.state='published';
  END IF;

  result:=pg_catalog.jsonb_build_object(
    'user_id', p_target,
    'full_name', /* Q47_ROLE_MASK_PROFILE */ CASE WHEN viewer_role IN ('tutor'::public.dli_role,'student'::public.dli_role) AND target_role IN ('owner'::public.dli_role,'admin'::public.dli_role,'assistant_admin'::public.dli_role) THEN CASE target_role WHEN 'owner'::public.dli_role THEN 'Owner'::text WHEN 'admin'::public.dli_role THEN 'Admin'::text WHEN 'assistant_admin'::public.dli_role THEN 'Assistant Admin'::text ELSE 'DLI staff'::text END ELSE COALESCE(NULLIF(personal.personal_name,''),person.full_name) END,
    'member_role', target_role::text,
    'avatar_path', personal.avatar_path,
    'subjects', taught_subjects
  );
  full_access:=viewer_role IN ('owner'::public.dli_role,'admin'::public.dli_role,'assistant_admin'::public.dli_role)
      OR auth.uid()=p_target;

  IF full_access THEN
    result:=result || pg_catalog.jsonb_build_object(
      'registered_email',person.email,
      'date_of_birth',personal.date_of_birth,
      'school_name',extra.school_name,
      'school_class',extra.school_class,
      'academic_interest',extra.academic_interest,
      'qualification',extra.qualification,
      'specializations',extra.specializations,
      'experience_years',extra.experience_years,
      'institution',extra.institution,
      'professional_title',extra.professional_title,
      'department',extra.department,
      'role_responsibilities',extra.role_responsibilities,
      'country',extra.country,
      'state_name',extra.state_name,
      'city',extra.city
    );
  ELSIF viewer_role='tutor'::public.dli_role AND target_role='student'::public.dli_role THEN
    result:=result || pg_catalog.jsonb_build_object(
      'school_name',extra.school_name,
      'school_class',extra.school_class,
      'academic_interest',extra.academic_interest
    );
  END IF;

  -- Audit the opening of other members' profiles; never store biodata.
  IF auth.uid()<>p_target THEN
    INSERT INTO private.dli_profile_view_audit(actor_id,viewed_user_id)
      VALUES(auth.uid(),p_target);
  END IF;
  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION private.dli_conference_eligible(p_room uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 SELECT auth.uid() IS NOT NULL AND EXISTS(
 SELECT 1 FROM public.dli_conference_rooms r
 WHERE r.id=p_room AND r.state<>'ended'
 AND (
   (r.room_type='admin_leadership'
      AND private.current_role() IN ('owner'::public.dli_role,
          'admin'::public.dli_role,'assistant_admin'::public.dli_role))
   OR (r.room_type='tutors_conference'
      AND private.current_role() IN ('owner'::public.dli_role,
          'admin'::public.dli_role,'assistant_admin'::public.dli_role,
          'tutor'::public.dli_role))
   OR (r.room_type='student_seminar'
      AND (
       private.current_role() IN ('owner'::public.dli_role,
          'admin'::public.dli_role,'assistant_admin'::public.dli_role,
          'tutor'::public.dli_role)
       OR (
        private.current_role()='student'::public.dli_role
        AND (r.audience='all' OR
          (r.audience='paid' AND private.dli_is_paid(auth.uid())) OR
          (r.audience='free' AND NOT private.dli_is_paid(auth.uid())))
        AND (r.cohort_id IS NULL OR EXISTS(
          SELECT 1 FROM public.dli_class_curricula cc
          JOIN public.teaching_classes c ON c.class_group_id=cc.class_group_id
          JOIN public.teaching_class_members m ON m.class_id=c.id
          WHERE cc.cohort_id=r.cohort_id AND c.state='published'
            AND m.student_id=auth.uid() AND private.dli_is_class_member(c.id,auth.uid())))
       )
      ))
 )
 );
$function$;

CREATE OR REPLACE FUNCTION public.dli_push_enqueue_due_conferences()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE inserted integer;
BEGIN
 INSERT INTO public.dli_push_outbox(kind,source_id,sender_id,recipient_id,title,body,
   destination,metadata,deliver_after,expires_at)
 SELECT 'conference_reminder',r.id,s.created_by,a.auth_user_id,
   'DLI conference starts soon',left(r.title,180)||' begins in about 10 minutes.',
   '/conferences',jsonb_build_object('roomId',r.id),
   now(),s.starts_at
 FROM public.dli_conference_schedules s
 JOIN public.dli_conference_rooms r ON r.id=s.room_id
 JOIN public.authorised_users a ON a.status='active'::public.dli_account_status
 WHERE r.state<>'ended' AND s.starts_at>now()+interval '8 minutes'
   AND s.starts_at<=now()+interval '10 minutes'
   AND (
    (r.room_type='admin_leadership' AND a.role IN('owner'::public.dli_role,
      'admin'::public.dli_role,'assistant_admin'::public.dli_role))
    OR (r.room_type='tutors_conference' AND a.role IN('owner'::public.dli_role,
      'admin'::public.dli_role,'assistant_admin'::public.dli_role,'tutor'::public.dli_role))
    OR (r.room_type='student_seminar' AND (
      a.role IN('owner'::public.dli_role,'admin'::public.dli_role,
        'assistant_admin'::public.dli_role,'tutor'::public.dli_role)
      OR (a.role='student'::public.dli_role
       AND (r.audience='all'
         OR (r.audience='paid' AND private.dli_is_paid(a.auth_user_id))
         OR (r.audience='free' AND NOT private.dli_is_paid(a.auth_user_id)))
       AND (r.cohort_id IS NULL OR EXISTS(
         SELECT 1 FROM public.dli_class_curricula cc
         JOIN public.teaching_classes c ON c.class_group_id=cc.class_group_id
         JOIN public.teaching_class_members m ON m.class_id=c.id
         WHERE cc.cohort_id=r.cohort_id AND c.state='published'
           AND m.student_id=a.auth_user_id AND private.dli_is_class_member(c.id,a.auth_user_id)))
      )
    ))
   )
 ON CONFLICT(kind,source_id,recipient_id) DO NOTHING;
 GET DIAGNOSTICS inserted=ROW_COUNT;
 RETURN inserted;
END;$function$;

commit;
