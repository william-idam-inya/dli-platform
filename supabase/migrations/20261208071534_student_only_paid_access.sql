-- One Student role. A row in dli_student_entitlements is the single grant to
-- the DLI workspace; active applicants retain only profile and application access.
begin;

-- Close the original unscoped enrollment RPC as well as its public wrapper.
-- New applications must use the programme/level scoped v2 flow below.
revoke all on function private.dli_enrollment_apply(text,uuid[]) from public,anon,authenticated;
revoke all on function public.dli_apply_paid(text,uuid[]) from public,anon,authenticated;

create or replace function private.current_account_role()
returns public.dli_role
language sql stable security definer set search_path = ''
as $$
  select au.role
  from public.authorised_users au
  where au.auth_user_id=(select auth.uid())
    and au.status='active'::public.dli_account_status
    and au.role is not null
    and au.email=lower(coalesce((select auth.jwt()->>'email'),''))
  limit 1;
$$;
revoke all on function private.current_account_role() from public,anon,authenticated;
grant execute on function private.current_account_role() to authenticated;

create or replace function private.dli_is_paid(p_user uuid)
returns boolean language sql stable security definer set search_path=''
as $$
  select exists(select 1 from public.dli_student_entitlements e where e.student_id=p_user)
$$;
revoke all on function private.dli_is_paid(uuid) from public,anon,authenticated;
grant execute on function private.dli_is_paid(uuid) to authenticated;

create or replace function private.current_role()
returns public.dli_role
language sql stable security definer set search_path = ''
as $$
  select au.role
  from public.authorised_users au
  where au.auth_user_id=(select auth.uid())
    and au.status='active'::public.dli_account_status
    and au.role is not null
    and au.email=lower(coalesce((select auth.jwt()->>'email'),''))
    and (au.role<>'student'::public.dli_role or private.dli_is_paid(au.auth_user_id))
  limit 1;
$$;
revoke all on function private.current_role() from public,anon,authenticated;
grant execute on function private.current_role() to authenticated;

-- Keep the verified identity record readable by its own active student account
-- before access is granted, without opening other registry rows.
alter policy authorised_users_read_role_scoped on public.authorised_users
using (
  (auth_user_id=(select auth.uid())
    and status='active'::public.dli_account_status
    and role is not null
    and role=private.current_account_role()
    and email=lower(coalesce((select auth.jwt()->>'email'),'')))
  or ((select private.current_role()) in
    ('owner'::public.dli_role,'admin'::public.dli_role,'assistant_admin'::public.dli_role)
    and role is not null and private.can_manage_dli_role(role))
);

-- Profile setup remains available to an active applicant whose workspace grant
-- has not yet been approved.
alter policy profiles_read_own_active on public.profiles
using (id=(select auth.uid()) and private.current_account_role() is not null);
alter policy profiles_edit_own_active on public.profiles
using (id=(select auth.uid()) and private.current_account_role() is not null)
with check (id=(select auth.uid()) and private.current_account_role() is not null);

alter policy dli_profile_self_read on public.dli_member_profiles
using (user_id=auth.uid() and private.current_account_role() is not null);
alter policy dli_profile_self_create on public.dli_member_profiles
with check (user_id=auth.uid() and private.current_account_role() is not null);
alter policy dli_profile_self_update on public.dli_member_profiles
using (user_id=auth.uid() and private.current_account_role() is not null)
with check (user_id=auth.uid() and private.current_account_role() is not null);

create or replace function private.dli_profile_guard()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if private.current_account_role() is null or auth.uid() is null or new.user_id<>auth.uid()
   or (tg_op='UPDATE' and (old.user_id<>new.user_id or old.created_at<>new.created_at))
 then raise exception 'Only the active account owner may update their profile' using errcode='42501';end if;
 if new.date_of_birth>current_date or new.date_of_birth<date '1900-01-01' then
   raise exception 'Invalid birth date' using errcode='23514';end if;
 if new.avatar_path is not null and not exists(
   select 1 from storage.objects o where o.bucket_id='dli-member-avatars'
    and o.name=new.avatar_path and o.owner_id=auth.uid()::text) then
   raise exception 'Upload your profile photo before saving it' using errcode='23514';end if;
 new.updated_at=now();return new;
end $$;
revoke all on function private.dli_profile_guard() from public,anon,authenticated;

alter policy dli_member_avatar_upload on storage.objects
with check(bucket_id='dli-member-avatars' and private.current_account_role() is not null
 and split_part(name,'/',1)=auth.uid()::text
 and name ~ ('^'||auth.uid()::text||'/[a-f0-9-]{36}[.](jpg|png|webp)$'));

alter policy dli_role_profile_read_self on public.dli_role_profiles
using (user_id=auth.uid() and private.current_account_role() is not null);
alter policy dli_role_profile_create_self on public.dli_role_profiles
with check (user_id=auth.uid() and private.current_account_role() is not null);
alter policy dli_role_profile_update_self on public.dli_role_profiles
using (user_id=auth.uid() and private.current_account_role() is not null)
with check (user_id=auth.uid() and private.current_account_role() is not null);

create or replace function private.dli_reserve_geocode_slot()
returns boolean language plpgsql security definer set search_path=''
as $$
begin
  if auth.uid() is null or private.current_account_role() is null then return false; end if;
  update private.dli_geocode_quota
     set next_allowed_at=clock_timestamp()+interval '1300 milliseconds'
   where id=1 and next_allowed_at<=clock_timestamp();
  return found;
end $$;

-- Entitlements are a single approved access grant. Applicant-only request,
-- proof, rate and bank reads use the verified registry identity instead.
drop policy if exists dli_entitlement_read on public.dli_student_entitlements;
create policy dli_entitlement_read on public.dli_student_entitlements
for select to authenticated using(
  (student_id=auth.uid() and private.current_account_role()='student'::public.dli_role)
  or private.current_role() in('owner'::public.dli_role,'admin'::public.dli_role,'assistant_admin'::public.dli_role)
);

drop policy if exists dli_upgrade_read on public.dli_enrollment_requests;
create policy dli_upgrade_read on public.dli_enrollment_requests for select to authenticated
using(
  (student_id=auth.uid() and private.current_account_role()='student'::public.dli_role)
  or private.current_role() in('owner'::public.dli_role,'admin'::public.dli_role)
);
drop policy if exists dli_upgrade_proof_read on public.dli_enrollment_proofs;
create policy dli_upgrade_proof_read on public.dli_enrollment_proofs for select to authenticated
using(
  (student_id=auth.uid() and private.current_account_role()='student'::public.dli_role)
  or private.current_role() in('owner'::public.dli_role,'admin'::public.dli_role)
);
drop policy if exists dli_upgrade_proof_submit on public.dli_enrollment_proofs;
create policy dli_upgrade_proof_submit on public.dli_enrollment_proofs for insert to authenticated
with check(student_id=auth.uid() and private.current_account_role()='student'::public.dli_role and exists(
  select 1 from public.dli_enrollment_requests r where r.id=request_id and r.student_id=auth.uid()
    and r.status in('awaiting_payment','rejected')));

create or replace function private.dli_enrollment_proof_guard()
returns trigger language plpgsql security definer set search_path='' as $$
declare r public.dli_enrollment_requests%rowtype;
begin
 if auth.uid() is null or private.current_account_role()<>'student'::public.dli_role then
   raise exception 'Not authorised' using errcode='42501';end if;
 select * into r from public.dli_enrollment_requests where id=new.request_id for update;
 if not found or r.student_id<>auth.uid() or r.status not in('awaiting_payment','rejected') then
   raise exception 'Not an active own application' using errcode='42501';end if;
 if new.object_path !~ ('^'||r.id::text||'/'||auth.uid()::text||'/[a-f0-9-]{36}[.](pdf|png|jpg|jpeg)$')
   or not exists(select 1 from storage.objects o where o.bucket_id='dli-enrolment-proofs'
     and o.name=new.object_path and o.owner_id=auth.uid()::text) then
   raise exception 'Upload a valid private receipt first' using errcode='23514';end if;
 new.student_id:=auth.uid();
 update public.dli_enrollment_requests set status='submitted',review_note='' where id=r.id;
 insert into public.audit_logs(actor_id,subject_id,event_type,details)
 values(auth.uid(),auth.uid(),'enrolment.proof_submitted',jsonb_build_object('request_id',r.id));
 return new;
end $$;
revoke all on function private.dli_enrollment_proof_guard() from public,anon,authenticated;

drop policy if exists upgrade_proof_upload on storage.objects;
create policy upgrade_proof_upload on storage.objects for insert to authenticated with check(
 bucket_id='dli-enrolment-proofs' and private.current_account_role()='student'::public.dli_role
 and split_part(name,'/',2)=auth.uid()::text
 and exists(select 1 from public.dli_enrollment_requests r where r.id::text=split_part(name,'/',1)
   and r.student_id=auth.uid() and r.status in('awaiting_payment','rejected')
   and name ~ ('^'||r.id::text||'/'||auth.uid()::text||'/[a-f0-9-]{36}[.](pdf|png|jpg|jpeg)$')));
drop policy if exists upgrade_proof_get on storage.objects;
create policy upgrade_proof_get on storage.objects for select to authenticated using(
 bucket_id='dli-enrolment-proofs' and storage.allow_only_operation('object.get_authenticated')
 and exists(select 1 from public.dli_enrollment_proofs p where p.object_path=name
   and ((p.student_id=auth.uid() and private.current_account_role()='student'::public.dli_role)
     or private.current_role() in('owner'::public.dli_role,'admin'::public.dli_role))));

drop policy if exists dli_upgrade_orphan_select on storage.objects;
create policy dli_upgrade_orphan_select on storage.objects for select to authenticated using(
 bucket_id='dli-enrolment-proofs' and owner_id=auth.uid()::text
 and private.current_account_role()='student'::public.dli_role
 and split_part(name,'/',2)=auth.uid()::text
 and not exists(select 1 from public.dli_enrollment_proofs p where p.object_path=name));
drop policy if exists dli_upgrade_orphan_delete on storage.objects;
create policy dli_upgrade_orphan_delete on storage.objects for delete to authenticated using(
 bucket_id='dli-enrolment-proofs' and owner_id=auth.uid()::text
 and private.current_account_role()='student'::public.dli_role
 and split_part(name,'/',2)=auth.uid()::text
 and not exists(select 1 from public.dli_enrollment_proofs p where p.object_path=name));

create or replace function private.dli_enrolment_selection_guard()
returns trigger language plpgsql security definer set search_path=''
as $$
declare requested integer; matched integer;
begin
 if auth.uid() is null or new.student_id is distinct from auth.uid()
    or private.current_account_role()<>'student'::public.dli_role then
   raise exception 'Active Student membership required' using errcode='42501';
 end if;
 if new.programme_id is null or new.academic_level_id is null
    or not exists(select 1 from public.programmes p
      where p.id=new.programme_id and p.is_active and p.code='dli-online')
    or not exists(select 1 from public.academic_levels l
      where l.id=new.academic_level_id and l.is_active) then
   raise exception 'Choose an active DLI programme and academic level' using errcode='23514';
 end if;
 requested:=coalesce(array_length(new.subject_ids,1),0);
 if requested<1 or requested>6 or
   (select count(distinct x.id) from unnest(new.subject_ids) as x(id))<>requested then
   raise exception 'Choose one to six distinct subjects' using errcode='23514';
 end if;
 select count(distinct c.subject_id) into matched from public.courses c
 join public.subjects s on s.id=c.subject_id and s.academic_level_id=c.academic_level_id and s.is_active
 where c.programme_id=new.programme_id and c.academic_level_id=new.academic_level_id
   and c.is_active and c.subject_id=any(new.subject_ids);
 if matched<>requested then
   raise exception 'Selected subjects must belong to the chosen programme and level' using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function private.dli_enrolment_selection_guard() from public,anon,authenticated;

create or replace function private.dli_enrolment_catalogue_read()
returns table(programme_id uuid,programme_name text,programme_code text,
 academic_level_id uuid,academic_level_name text,level_sort_order integer,
 subject_id uuid,subject_name text)
language sql stable security definer set search_path=''
as $$
 select distinct p.id,p.name,p.code,l.id,l.name,l.sort_order,s.id,s.name
 from public.programmes p join public.courses c on c.programme_id=p.id and c.is_active
 join public.academic_levels l on l.id=c.academic_level_id and l.is_active
 join public.subjects s on s.id=c.subject_id and s.academic_level_id=c.academic_level_id and s.is_active
 where p.is_active and p.code='dli-online'
   and private.current_account_role()='student'::public.dli_role;
$$;
revoke all on function private.dli_enrolment_catalogue_read() from public,anon,authenticated;
grant execute on function private.dli_enrolment_catalogue_read() to authenticated;

create or replace function private.dli_enrolment_apply_v2(
 p_plan text,p_programme uuid,p_level uuid,p_subjects uuid[]
) returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;v_price numeric;
begin
 if auth.uid() is null or private.current_account_role()<>'student'::public.dli_role then
  raise exception 'Active Student required' using errcode='42501';
 end if;
 if private.dli_is_paid(auth.uid()) then
  raise exception 'Student access is already active' using errcode='23514';
 end if;
 if p_plan<>'dli_online_comprehensive' then
  raise exception 'Only the current DLI-ONLINE comprehensive tutorial plan is open for new applications'
   using errcode='23514';
 end if;
 select student_monthly_ngn into v_price from public.dli_current_finance_rates
  where audience_role='student' and plan_code=p_plan;
 if v_price is null then raise exception 'Current student finance rate is unavailable' using errcode='55000';end if;
 if exists(select 1 from public.dli_enrollment_requests where student_id=auth.uid()
   and status in('awaiting_payment','submitted','approved')) then
  raise exception 'An application is already active' using errcode='23505';
 end if;
 insert into public.dli_enrollment_requests
  (student_id,plan_code,programme_id,academic_level_id,subject_ids,amount_ngn)
 values(auth.uid(),p_plan,p_programme,p_level,p_subjects,v_price) returning id into v_id;
 insert into public.audit_logs(actor_id,subject_id,event_type,details)
 values(auth.uid(),auth.uid(),'enrolment.requested',jsonb_build_object('request_id',v_id,
   'plan_code',p_plan,'programme_id',p_programme,'academic_level_id',p_level));
 return v_id;
end $$;
revoke all on function private.dli_enrolment_apply_v2(text,uuid,uuid,uuid[]) from public,anon,authenticated;
grant execute on function private.dli_enrolment_apply_v2(text,uuid,uuid,uuid[]) to authenticated;

create or replace function private.dli_enrollment_review(
 p_id uuid,p_decision text,p_note text,p_credit_date date,p_reference text
) returns boolean language plpgsql security definer set search_path='' as $$
declare r public.dli_enrollment_requests%rowtype;
begin
 if auth.uid() is null or private.current_role() not in
  ('owner'::public.dli_role,'admin'::public.dli_role,'assistant_admin'::public.dli_role) then
  raise exception 'Authorised DLI administration required' using errcode='42501';end if;
 if p_decision not in('approved','rejected') or length(coalesce(p_note,''))>500 then
  raise exception 'Invalid decision or review note' using errcode='23514';end if;
 select * into r from public.dli_enrollment_requests where id=p_id for update;
 if not found or r.status<>'submitted' or
  not exists(select 1 from public.dli_enrollment_proofs where request_id=r.id) then
  raise exception 'An uploaded receipt awaiting review is required' using errcode='23514';end if;
 if p_decision='approved' and (p_credit_date is null or p_credit_date>current_date
   or length(btrim(coalesce(p_reference,'')))<6 or length(p_reference)>120) then
  raise exception 'Verify actual bank credit date and reference outside the app before approval' using errcode='23514';end if;
 update public.dli_enrollment_requests set status=p_decision,reviewed_at=now(),reviewed_by=auth.uid(),
   review_note=coalesce(p_note,'') where id=p_id;
 if p_decision='approved' then
  insert into public.dli_student_entitlements(student_id,paid_since,approved_by)
  values(r.student_id,now(),auth.uid())
  on conflict(student_id) do update set paid_since=now(),approved_by=auth.uid(),updated_at=now();
 end if;
 insert into public.audit_logs(actor_id,subject_id,event_type,details)
 values(auth.uid(),r.student_id,'enrolment.'||p_decision,
  jsonb_build_object('request_id',p_id,'plan',r.plan_code,
   'credit_verified_on',case when p_decision='approved' then p_credit_date else null end));
 return true;
end $$;

drop policy if exists dli_current_finance_rates_role_read on public.dli_current_finance_rates;
create policy dli_current_finance_rates_role_read on public.dli_current_finance_rates
for select to authenticated using(
 private.current_role() in('owner'::public.dli_role,'admin'::public.dli_role)
 or audience_role=coalesce(private.current_role(),private.current_account_role())::text
);

drop policy if exists bank_read on public.private_bank_details;
create policy bank_read on public.private_bank_details for select to authenticated using(
 private.current_role() in('owner'::public.dli_role,'admin'::public.dli_role)
 or (is_active and private.current_account_role()='student'::public.dli_role and
   (exists(select 1 from public.private_student_fees f where f.student_id=auth.uid())
    or exists(select 1 from public.dli_enrollment_requests r where r.student_id=auth.uid()
      and r.status in('awaiting_payment','submitted','rejected'))))
);

-- Remove the tier field from the directory contract; staff and management see
-- one Student role, while existing executive-name masking remains in force.
drop function public.dli_people_directory();
drop function private.dli_people_directory_impl();
create function private.dli_people_directory_impl()
returns table(user_id uuid,full_name text,member_role text)
language sql stable security definer set search_path=''
as $$
 select a.auth_user_id,
   case when private.current_role() in('tutor'::public.dli_role,'student'::public.dli_role)
       and a.role in('owner'::public.dli_role,'admin'::public.dli_role,'assistant_admin'::public.dli_role)
     then case a.role when 'owner'::public.dli_role then 'Owner'
       when 'admin'::public.dli_role then 'Admin'
       else 'Assistant Admin' end
     else a.full_name end,
   a.role::text
 from public.authorised_users a
 where auth.uid() is not null
   and private.current_role() in('owner'::public.dli_role,'admin'::public.dli_role,
     'assistant_admin'::public.dli_role,'tutor'::public.dli_role,'student'::public.dli_role)
   and a.status='active'::public.dli_account_status and a.auth_user_id is not null
   and (private.current_role() in('owner'::public.dli_role,'admin'::public.dli_role,'assistant_admin'::public.dli_role)
     or a.role in('owner'::public.dli_role,'admin'::public.dli_role,'assistant_admin'::public.dli_role))
 order by case a.role when 'owner'::public.dli_role then 1 when 'admin'::public.dli_role then 2
   when 'assistant_admin'::public.dli_role then 3 when 'tutor'::public.dli_role then 4 else 5 end,
   a.full_name;
$$;
create function public.dli_people_directory()
returns table(user_id uuid,full_name text,member_role text)
language sql stable security invoker set search_path=''
as $$ select * from private.dli_people_directory_impl(); $$;
revoke all on function private.dli_people_directory_impl(),public.dli_people_directory()
 from public,anon,authenticated;
grant execute on function private.dli_people_directory_impl(),public.dli_people_directory() to authenticated;

-- Free Demo and Scholars Club are retired from current class workflows. Keep
-- the historical rows, but never publish or disclose those classes to learners.
create or replace function private.dli_is_class_member(p_class uuid,p_user uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select exists(select 1 from public.teaching_class_members m
   join public.teaching_classes c on c.id=m.class_id
   where m.class_id=p_class and m.student_id=p_user and m.is_active
     and m.class_is_published and c.class_type<>'free_demo');
$$;

create or replace function private.dli_is_active_co_tutor(p_class uuid,p_tutor uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select p_class is not null and p_tutor is not null and exists(
  select 1 from public.dli_class_co_tutors x
  join public.teaching_classes c on c.id=x.class_id
  join public.authorised_users u on u.auth_user_id=x.tutor_id
  where x.class_id=p_class and x.tutor_id=p_tutor and x.is_active
    and c.class_type<>'free_demo' and c.state='published'
    and u.role='tutor'::public.dli_role and u.status='active'::public.dli_account_status
 );
$$;

create or replace function private.dli_is_free_demo(p_class uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select false $$;
revoke all on function private.dli_is_free_demo(uuid) from public,anon,authenticated;
grant execute on function private.dli_is_free_demo(uuid) to authenticated;

create or replace function private.dli_block_free_demo_class()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.class_type='free_demo' and new.state<>'archived' then
  raise exception 'Free Demo classes are no longer available. Choose a DLI-ONLINE class type.'
    using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function private.dli_block_free_demo_class() from public,anon,authenticated;
drop trigger if exists dli_block_free_demo_class on public.teaching_classes;
create trigger dli_block_free_demo_class before insert or update on public.teaching_classes
for each row execute function private.dli_block_free_demo_class();

drop policy if exists teaching_classes_read on public.teaching_classes;
create policy teaching_classes_read on public.teaching_classes for select to authenticated using(
 private.current_role() in('owner'::public.dli_role,'admin'::public.dli_role,'assistant_admin'::public.dli_role)
 or (state='published' and class_type<>'free_demo'
   and private.current_role()='tutor'::public.dli_role and tutor_id=auth.uid())
 or (state='published' and class_type<>'free_demo'
   and private.current_role()='student'::public.dli_role and private.dli_is_paid(auth.uid())
   and private.dli_is_class_member(id,auth.uid()))
);
drop policy if exists teaching_members_read on public.teaching_class_members;
create policy teaching_members_read on public.teaching_class_members for select to authenticated using(
 private.current_role() in('owner'::public.dli_role,'admin'::public.dli_role,'assistant_admin'::public.dli_role)
 or (is_active and class_is_published and private.current_role()='tutor'::public.dli_role
   and tutor_id=auth.uid() and exists(select 1 from public.teaching_classes c
     where c.id=class_id and c.class_type<>'free_demo'))
 or (is_active and class_is_published and private.current_role()='student'::public.dli_role
   and student_id=auth.uid() and private.dli_is_paid(auth.uid())
   and exists(select 1 from public.teaching_classes c where c.id=class_id and c.class_type<>'free_demo'))
);

create or replace function private.can_read_dli_offering(p_offering_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select auth.uid() is not null and exists(
  select 1 from public.course_offerings o
  join public.courses c on c.id=o.course_id and c.is_active
  join public.cohorts h on h.id=o.cohort_id and h.is_active
  join public.programmes p on p.id=o.programme_id and p.is_active
  join public.academic_levels l on l.id=o.academic_level_id and l.is_active
  join public.subjects s on s.id=c.subject_id and s.is_active
  where o.id=p_offering_id and o.is_active and p.code='dli-online'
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
        and exists(select 1 from public.student_enrolments e where e.offering_id=o.id
          and e.student_id=auth.uid() and e.is_active)
        and (not exists(select 1 from public.teaching_classes tc where tc.offering_id=o.id)
          or exists(select 1 from public.teaching_classes tc
            join public.teaching_class_members m on m.class_id=tc.id
            where tc.offering_id=o.id and tc.state='published' and tc.class_type<>'free_demo'
              and m.student_id=auth.uid() and m.is_active and m.class_is_published)))
    )
 );
$$;

create or replace function private.can_edit_dli_offering(p_offering_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select auth.uid() is not null and exists(
  select 1 from public.course_offerings o
  join public.courses c on c.id=o.course_id and c.is_active
  join public.cohorts h on h.id=o.cohort_id and h.is_active
  join public.programmes p on p.id=o.programme_id and p.is_active
  join public.academic_levels l on l.id=o.academic_level_id and l.is_active
  join public.subjects s on s.id=c.subject_id and s.is_active
  where o.id=p_offering_id and o.is_active and p.code='dli-online'
    and h.programme_id=o.programme_id and h.academic_level_id=o.academic_level_id
    and c.programme_id=o.programme_id and c.academic_level_id=o.academic_level_id
    and (private.current_role() in('owner'::public.dli_role,'admin'::public.dli_role,'assistant_admin'::public.dli_role)
      or (private.current_role()='tutor'::public.dli_role and exists(
        select 1 from public.tutor_assignments a where a.offering_id=o.id and a.tutor_id=auth.uid() and a.is_active
          and (not exists(select 1 from public.teaching_classes tc where tc.offering_id=o.id)
            or exists(select 1 from public.teaching_classes tc where tc.offering_id=o.id and tc.state<>'archived'
              and (tc.tutor_id=auth.uid() or private.dli_is_active_co_tutor(tc.id,auth.uid())))))))
 );
$$;

drop policy if exists dli_class_co_tutors_read on public.dli_class_co_tutors;
create policy dli_class_co_tutors_read on public.dli_class_co_tutors for select to authenticated using(
 private.current_role() in('owner'::public.dli_role,'admin'::public.dli_role,'assistant_admin'::public.dli_role)
 or (private.current_role()='tutor'::public.dli_role and exists(
   select 1 from public.teaching_classes c where c.id=class_id and c.class_type<>'free_demo'
    and c.state='published' and (c.tutor_id=auth.uid() or private.dli_is_active_co_tutor(c.id,auth.uid()))))
 or (private.current_role()='student'::public.dli_role and private.dli_is_paid(auth.uid()) and exists(
   select 1 from public.teaching_classes c where c.id=class_id and c.class_type<>'free_demo'
    and c.state='published' and private.dli_is_class_member(c.id,auth.uid())))
);

drop policy if exists teaching_classes_co_tutor_read on public.teaching_classes;
create policy teaching_classes_co_tutor_read on public.teaching_classes for select to authenticated using(
 private.current_role()='tutor'::public.dli_role and class_type<>'free_demo'
 and private.dli_is_active_co_tutor(id,auth.uid()));
drop policy if exists teaching_members_co_tutor_read on public.teaching_class_members;
create policy teaching_members_co_tutor_read on public.teaching_class_members for select to authenticated using(
 private.current_role()='tutor'::public.dli_role and is_active and class_is_published
 and exists(select 1 from public.teaching_classes c where c.id=class_id and c.class_type<>'free_demo')
 and private.dli_is_active_co_tutor(class_id,auth.uid()));

create or replace function private.can_read_class_drive_folder(p_class_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select case
  when private.current_role() in('owner'::public.dli_role,'admin'::public.dli_role,'assistant_admin'::public.dli_role)
    then exists(select 1 from public.teaching_classes c where c.id=p_class_id)
  else exists(select 1 from public.teaching_classes c where c.id=p_class_id
    and c.state='published' and c.class_type<>'free_demo' and (
      (private.current_role()='tutor'::public.dli_role and
        (c.tutor_id=auth.uid() or exists(select 1 from public.dli_class_co_tutors ct
          where ct.class_id=c.id and ct.tutor_id=auth.uid() and ct.is_active)))
      or (private.current_role()='student'::public.dli_role and private.dli_is_paid(auth.uid())
        and exists(select 1 from public.teaching_class_members m where m.class_id=c.id
          and m.student_id=auth.uid() and m.is_active and m.class_is_published))
    ))
 end;
$$;

-- Retire the old catalogue branch while retaining its rows for historical review.
update public.programmes set is_active=false where code='dli-scholars-club' and is_active;
update public.cohorts set is_active=false
 where is_active and programme_id in(select id from public.programmes where code='dli-scholars-club');
update public.course_offerings set is_active=false
 where is_active and programme_id in(select id from public.programmes where code='dli-scholars-club');

-- The invitation links belonged to the retired Scholars Club onboarding flow.
update public.institutional_group_links set invite_url=null
where setting_key in('dli_scholars_students','dli_scholars_tutors') and invite_url is not null;

-- Rows whose only meaning was a Free tier never granted access. Preserve the
-- student accounts, applications, payment evidence, class history and audits.
delete from public.dli_student_entitlements where tier<>'paid';
alter table public.dli_student_entitlements drop column tier;

commit;
