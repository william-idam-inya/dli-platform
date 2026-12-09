-- DLI financial terms are explicitly configured per programme. No platform-wide
-- student fee or tutor compensation defaults remain active.

alter table public.dli_program_tutor_compensation
  add column student_monthly_ngn numeric(12,2);

-- These two rows were copies of the old platform-wide default. Remove them so
-- each existing programme waits for an authorised Admin to enter its own terms.
delete from public.dli_program_tutor_compensation;

alter table public.dli_program_tutor_compensation
  alter column student_monthly_ngn set not null;
alter table public.dli_program_tutor_compensation
  add constraint dli_program_finance_student_fee_check
  check (student_monthly_ngn > 0 and student_monthly_ngn <= 100000000);

-- If an Admin permanently deletes a programme, remove its current terms with it;
-- the audit history remains and records the removed values.
alter table public.dli_program_tutor_compensation
  drop constraint dli_program_tutor_compensation_programme_id_fkey;
alter table public.dli_program_tutor_compensation
  add constraint dli_program_tutor_compensation_programme_id_fkey
  foreign key (programme_id) references public.programmes(id) on delete cascade;

create or replace function private.audit_dli_program_tutor_compensation()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    insert into public.audit_logs(actor_id, event_type, details)
    values(auth.uid(), 'finance.programme_terms_removed', jsonb_build_object(
      'programme_id', old.programme_id,
      'student_monthly_ngn', old.student_monthly_ngn,
      'tutor_per_class_ngn', old.tutor_per_class_ngn,
      'tutor_data_allowance_monthly_ngn', old.tutor_data_allowance_monthly_ngn
    ));
    return old;
  end if;
  insert into public.audit_logs(actor_id, event_type, details)
  values(auth.uid(), 'finance.programme_tutor_terms_changed', jsonb_build_object(
    'programme_id', new.programme_id,
    'previous_student_monthly_ngn', case when tg_op = 'UPDATE' then old.student_monthly_ngn else null end,
    'student_monthly_ngn', new.student_monthly_ngn,
    'previous_tutor_per_class_ngn', case when tg_op = 'UPDATE' then old.tutor_per_class_ngn else null end,
    'tutor_per_class_ngn', new.tutor_per_class_ngn,
    'previous_tutor_data_allowance_monthly_ngn', case when tg_op = 'UPDATE' then old.tutor_data_allowance_monthly_ngn else null end,
    'tutor_data_allowance_monthly_ngn', new.tutor_data_allowance_monthly_ngn
  ));
  return new;
end $$;
drop trigger dli_program_tutor_compensation_audit on public.dli_program_tutor_compensation;
create trigger dli_program_tutor_compensation_audit
  after insert or update or delete on public.dli_program_tutor_compensation
  for each row execute function private.audit_dli_program_tutor_compensation();
revoke all on function private.audit_dli_program_tutor_compensation() from public, anon, authenticated;

-- Programme creation and its three financial terms commit together. Direct
-- authenticated INSERTs are removed so the UI cannot create an unpriced program.
revoke insert on public.programmes from public, anon, authenticated;

create or replace function public.dli_admin_create_programme_with_terms(
  p_name text,
  p_code text,
  p_description text,
  p_student_monthly_ngn numeric,
  p_tutor_per_class_ngn numeric,
  p_tutor_data_allowance_monthly_ngn numeric
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_programme_id uuid;
  v_name text := btrim(coalesce(p_name, ''));
  v_code text := lower(btrim(coalesce(p_code, '')));
  v_description text := btrim(coalesce(p_description, ''));
begin
  if auth.uid() is null or private.current_role() not in
    ('owner'::public.dli_role, 'admin'::public.dli_role) then
    raise exception 'Programme creation requires Owner/Admin access' using errcode = '42501';
  end if;
  if length(v_name) < 2 or length(v_name) > 160
     or v_code !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(v_code) > 60
     or length(v_description) > 1000 then
    raise exception 'Enter a valid programme name, code and description' using errcode = '23514';
  end if;
  if p_student_monthly_ngn is null or p_student_monthly_ngn <= 0 or p_student_monthly_ngn > 100000000
     or p_tutor_per_class_ngn is null or p_tutor_per_class_ngn <= 0 or p_tutor_per_class_ngn > 100000000
     or p_tutor_data_allowance_monthly_ngn is null or p_tutor_data_allowance_monthly_ngn < 0
     or p_tutor_data_allowance_monthly_ngn > 100000000 then
    raise exception 'Enter valid programme student and tutor amounts' using errcode = '23514';
  end if;

  insert into public.programmes(code, name, description)
  values(v_code, v_name, v_description)
  returning id into v_programme_id;

  insert into public.dli_program_tutor_compensation(
    programme_id, student_monthly_ngn, tutor_per_class_ngn,
    tutor_data_allowance_monthly_ngn
  ) values(
    v_programme_id, p_student_monthly_ngn, p_tutor_per_class_ngn,
    p_tutor_data_allowance_monthly_ngn
  );
  return v_programme_id;
end $$;
revoke all on function public.dli_admin_create_programme_with_terms(text,text,text,numeric,numeric,numeric)
  from public, anon, authenticated;
grant execute on function public.dli_admin_create_programme_with_terms(text,text,text,numeric,numeric,numeric)
  to authenticated;

-- Only programmes with current student terms are offered to student applicants.
create or replace function private.dli_enrolment_catalogue_read()
returns table (
  programme_id uuid, programme_name text, programme_code text,
  academic_level_id uuid, academic_level_name text, level_sort_order integer,
  subject_id uuid, subject_name text
)
language sql stable security definer set search_path = '' as $$
  select distinct p.id, p.name, p.code, l.id, l.name, l.sort_order, s.id, s.name
  from public.programmes p
  join public.dli_program_tutor_compensation terms
    on terms.programme_id = p.id and terms.student_monthly_ngn > 0
  join public.courses c on c.programme_id = p.id and c.is_active
  join public.academic_levels l on l.id = c.academic_level_id and l.is_active
  join public.subjects s on s.id = c.subject_id
    and s.academic_level_id = c.academic_level_id and s.is_active
  where p.is_active and p.code = 'dli-online'
    and private.current_account_role() = 'student'::public.dli_role;
$$;
revoke all on function private.dli_enrolment_catalogue_read() from public, anon, authenticated;
grant execute on function private.dli_enrolment_catalogue_read() to authenticated;

create or replace function public.dli_enrolment_programme_fee(p_programme uuid)
returns numeric
language plpgsql stable security definer set search_path = '' as $$
declare v_price numeric;
begin
  if auth.uid() is null or private.current_account_role() <> 'student'::public.dli_role then
    raise exception 'Student programme fee access is restricted' using errcode = '42501';
  end if;
  if p_programme is null or not exists(
    select 1 from private.dli_enrolment_catalogue_read() c
    where c.programme_id = p_programme
  ) then
    return null;
  end if;
  select terms.student_monthly_ngn into v_price
  from public.dli_program_tutor_compensation terms
  where terms.programme_id = p_programme;
  return v_price;
end $$;
revoke all on function public.dli_enrolment_programme_fee(uuid) from public, anon, authenticated;
grant execute on function public.dli_enrolment_programme_fee(uuid) to authenticated;

-- Freeze each new application at the selected programme's explicitly saved fee.
create or replace function private.dli_enrolment_apply_v2(
  p_plan text, p_programme uuid, p_level uuid, p_subjects uuid[]
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_price numeric;
begin
  if auth.uid() is null or private.current_account_role() <> 'student'::public.dli_role then
    raise exception 'Active Student required' using errcode = '42501';
  end if;
  if private.dli_is_paid(auth.uid()) then
    raise exception 'Student access is already active' using errcode = '23514';
  end if;
  if p_plan <> 'dli_online_comprehensive' then
    raise exception 'Only the current DLI-ONLINE comprehensive tutorial plan is open for new applications'
      using errcode = '23514';
  end if;
  select terms.student_monthly_ngn into v_price
  from public.dli_program_tutor_compensation terms
  join public.programmes p on p.id = terms.programme_id and p.is_active
  where terms.programme_id = p_programme and p.code = 'dli-online';
  if v_price is null then
    raise exception 'The selected programme does not have student fee terms yet' using errcode = '55000';
  end if;
  if exists(
    select 1 from public.dli_enrollment_requests
    where student_id = auth.uid() and status in ('awaiting_payment', 'submitted', 'approved')
  ) then
    raise exception 'An application is already active' using errcode = '23505';
  end if;
  insert into public.dli_enrollment_requests
    (student_id, plan_code, programme_id, academic_level_id, subject_ids, amount_ngn)
  values(auth.uid(), p_plan, p_programme, p_level, p_subjects, v_price)
  returning id into v_id;
  insert into public.audit_logs(actor_id, subject_id, event_type, details)
  values(auth.uid(), auth.uid(), 'enrolment.requested', jsonb_build_object(
    'request_id', v_id, 'plan_code', p_plan,
    'programme_id', p_programme, 'academic_level_id', p_level
  ));
  return v_id;
end $$;
revoke all on function private.dli_enrolment_apply_v2(text,uuid,uuid,uuid[]) from public, anon, authenticated;
grant execute on function private.dli_enrolment_apply_v2(text,uuid,uuid,uuid[]) to authenticated;

drop table public.dli_current_finance_rates;
