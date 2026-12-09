-- Track what DLI schedules separately from what the bank has already paid.
alter table public.dli_program_tutor_compensation
  add column tutor_payout_day smallint check (tutor_payout_day between 1 and 31);

create table public.dli_programme_payroll_cycles (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references auth.users(id) on delete cascade,
  tutor_name text not null,
  -- Historical payroll retains the programme identity and label if the catalogue is removed.
  programme_id uuid not null,
  programme_name text not null,
  payout_month date not null check (extract(day from payout_month) = 1),
  scheduled_on date not null check (
    scheduled_on >= payout_month and scheduled_on < payout_month + interval '1 month'
  ),
  tutor_per_class_ngn numeric(12,2) not null check (tutor_per_class_ngn > 0),
  tutor_data_allowance_monthly_ngn numeric(12,2) not null check (tutor_data_allowance_monthly_ngn >= 0),
  verified_classes integer check (verified_classes between 0 and 10000),
  expected_amount_ngn numeric(12,2) generated always as (
    tutor_per_class_ngn * verified_classes + tutor_data_allowance_monthly_ngn
  ) stored check (expected_amount_ngn between 0 and 100000000),
  cancelled_at timestamptz,
  unique (tutor_id, programme_id, payout_month)
);

create index dli_programme_payroll_cycles_month_idx
  on public.dli_programme_payroll_cycles(payout_month, scheduled_on desc);
create index dli_programme_payroll_cycles_programme_idx
  on public.dli_programme_payroll_cycles(programme_id, scheduled_on);
alter table public.dli_programme_payroll_cycles enable row level security;
revoke all on public.dli_programme_payroll_cycles from public, anon, authenticated;
grant select on public.dli_programme_payroll_cycles to authenticated;
create policy dli_programme_payroll_cycles_read
  on public.dli_programme_payroll_cycles for select to authenticated using (
    (select private.current_role()) in ('owner', 'admin')
    or ((select private.current_role()) = 'tutor' and tutor_id = (select auth.uid()))
  );

alter table public.dli_manual_tutor_payments
  add column payout_cycle_id uuid unique references public.dli_programme_payroll_cycles(id);
create index dli_manual_tutor_payments_date_idx on public.dli_manual_tutor_payments(paid_on desc);

-- One tutor and programme can be linked by several classes or offerings. The
-- set union below keeps the rate and allowance from being counted twice.
create view private.dli_active_tutor_programmes as
  select coalesce(c.programme_id, o.programme_id) as programme_id, c.tutor_id
  from public.teaching_classes c
  left join public.course_offerings o on o.id = c.offering_id
  where c.state in ('draft', 'published') and coalesce(c.programme_id, o.programme_id) is not null
  union
  select coalesce(c.programme_id, o.programme_id), co.tutor_id
  from public.teaching_classes c
  join public.dli_class_co_tutors co on co.class_id = c.id and co.is_active
  left join public.course_offerings o on o.id = c.offering_id
  where c.state in ('draft', 'published') and coalesce(c.programme_id, o.programme_id) is not null
  union
  select o.programme_id, a.tutor_id
  from public.tutor_assignments a
  join public.course_offerings o on o.id = a.offering_id and o.is_active
  join public.courses course on course.id = o.course_id and course.is_active
  join public.cohorts cohort on cohort.id = o.cohort_id and cohort.is_active
  join public.academic_levels level on level.id = o.academic_level_id and level.is_active
  where a.is_active;

revoke all on private.dli_active_tutor_programmes from public, anon, authenticated;

create function private.dli_reconcile_tutor_payroll(p_programme uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  v_month date := date_trunc('month', v_today)::date;
begin
  -- Preserve accrued and verified cycles when a tutor is removed. Cancel
  -- upcoming, unverified cycles if their last eligible assignment is gone.
  update public.dli_programme_payroll_cycles cycle
  set cancelled_at = now()
  where cycle.programme_id = p_programme
    and cycle.scheduled_on > v_today
    and cycle.cancelled_at is null
    and cycle.verified_classes is null
    and not exists (
      select 1 from private.dli_active_tutor_programmes active
      join public.programmes p on p.id = active.programme_id and p.is_active
      join public.dli_program_tutor_compensation terms
        on terms.programme_id = p.id and terms.tutor_payout_day is not null
      join public.authorised_users u on u.auth_user_id = active.tutor_id
        and u.role = 'tutor' and u.status = 'active'
      where active.programme_id = cycle.programme_id and active.tutor_id = cycle.tutor_id
    );

  with eligible as (
    select a.tutor_id, u.full_name, p.id as programme_id, p.name,
      terms.tutor_payout_day, terms.tutor_per_class_ngn, terms.tutor_data_allowance_monthly_ngn
    from private.dli_active_tutor_programmes a
    join public.programmes p on p.id = a.programme_id and p.is_active
    join public.dli_program_tutor_compensation terms
      on terms.programme_id = p.id and terms.tutor_payout_day is not null
    join public.authorised_users u on u.auth_user_id = a.tutor_id
      and u.role = 'tutor' and u.status = 'active'
    where a.programme_id = p_programme
  ), dates as (
    select e.*,
      least(v_month + (e.tutor_payout_day - 1), (v_month + interval '1 month - 1 day')::date) as this_month,
      least((v_month + interval '1 month')::date + (e.tutor_payout_day - 1),
        (v_month + interval '2 months - 1 day')::date) as next_month
    from eligible e
  ), upcoming as (
    select dates.*, case when this_month >= v_today then this_month else next_month end as payout_date
    from dates
  )
  insert into public.dli_programme_payroll_cycles as cycle(
    tutor_id, tutor_name, programme_id, programme_name, payout_month, scheduled_on,
    tutor_per_class_ngn, tutor_data_allowance_monthly_ngn
  )
  select tutor_id, full_name, programme_id, name, date_trunc('month', payout_date)::date, payout_date,
    tutor_per_class_ngn, tutor_data_allowance_monthly_ngn
  from upcoming
  on conflict (tutor_id, programme_id, payout_month) do update
  set cancelled_at = null, scheduled_on = excluded.scheduled_on,
    tutor_name = excluded.tutor_name, programme_name = excluded.programme_name,
    tutor_per_class_ngn = excluded.tutor_per_class_ngn,
    tutor_data_allowance_monthly_ngn = excluded.tutor_data_allowance_monthly_ngn
  where cycle.cancelled_at is not null;
end $$;

create function private.dli_watch_payroll_assignments()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_old_programme uuid;
  v_new_programme uuid;
  v_programme uuid;
begin
  if tg_table_name = 'teaching_classes' then
    if tg_op <> 'INSERT' then
      v_old_programme := coalesce(old.programme_id, (
        select programme_id from public.course_offerings where id = old.offering_id
      ));
    end if;
    if tg_op <> 'DELETE' then
      v_new_programme := coalesce(new.programme_id, (
        select programme_id from public.course_offerings where id = new.offering_id
      ));
    end if;
  elsif tg_table_name in ('dli_program_tutor_compensation', 'course_offerings') then
    if tg_op <> 'INSERT' then v_old_programme := old.programme_id; end if;
    if tg_op <> 'DELETE' then v_new_programme := new.programme_id; end if;
  elsif tg_table_name = 'programmes' then
    v_new_programme := new.id;
  elsif tg_table_name = 'dli_class_co_tutors' then
    if tg_op <> 'INSERT' then
      select coalesce(c.programme_id, o.programme_id) into v_old_programme
      from public.teaching_classes c left join public.course_offerings o on o.id = c.offering_id
      where c.id = old.class_id;
    end if;
    if tg_op <> 'DELETE' then
      select coalesce(c.programme_id, o.programme_id) into v_new_programme
      from public.teaching_classes c left join public.course_offerings o on o.id = c.offering_id
      where c.id = new.class_id;
    end if;
  elsif tg_table_name = 'tutor_assignments' then
    if tg_op <> 'INSERT' then
      select programme_id into v_old_programme from public.course_offerings where id = old.offering_id;
    end if;
    if tg_op <> 'DELETE' then
      select programme_id into v_new_programme from public.course_offerings where id = new.offering_id;
    end if;
  end if;
  for v_programme in
    select distinct id from unnest(array[v_old_programme, v_new_programme]) as programme(id)
    where id is not null order by id
  loop
    perform private.dli_reconcile_tutor_payroll(v_programme);
  end loop;
  return null;
end $$;

create trigger dli_payroll_primary_class_assignment
  after insert or delete or update of programme_id, offering_id, tutor_id, state on public.teaching_classes
  for each row execute function private.dli_watch_payroll_assignments();
create trigger dli_payroll_co_tutor_assignment
  after insert or delete or update of tutor_id, is_active on public.dli_class_co_tutors
  for each row execute function private.dli_watch_payroll_assignments();
create trigger dli_payroll_offering_assignment
  after insert or delete or update of offering_id, tutor_id, is_active on public.tutor_assignments
  for each row execute function private.dli_watch_payroll_assignments();
create trigger dli_payroll_offering_availability
  after update of is_active, programme_id on public.course_offerings
  for each row execute function private.dli_watch_payroll_assignments();
create trigger dli_payroll_programme_availability
  after update of is_active on public.programmes
  for each row execute function private.dli_watch_payroll_assignments();
create trigger dli_payroll_terms_availability
  after insert or delete or update of tutor_payout_day on public.dli_program_tutor_compensation
  for each row execute function private.dli_watch_payroll_assignments();

-- Create the next cycle as payout dates pass, even if nobody opens the app.
create function private.dli_reconcile_all_tutor_payroll()
returns void language plpgsql security definer set search_path = '' as $$
declare v_programme uuid;
begin
  for v_programme in
    select programme_id from public.dli_program_tutor_compensation where tutor_payout_day is not null
    union
    select programme_id from public.dli_programme_payroll_cycles
    where scheduled_on >= (now() at time zone 'Africa/Lagos')::date and cancelled_at is null
  loop
    perform private.dli_reconcile_tutor_payroll(v_programme);
  end loop;
end $$;
revoke all on function private.dli_reconcile_tutor_payroll(uuid),
  private.dli_watch_payroll_assignments(), private.dli_reconcile_all_tutor_payroll()
  from public, anon, authenticated;

select cron.schedule('dli-programme-payroll-cycles', '15 23 * * *',
  'select private.dli_reconcile_all_tutor_payroll()');

-- Reuse the existing atomic programme creation and its role checks while
-- adding the day to the same transaction. Older clients can still save terms.
create function public.dli_admin_create_programme_with_terms(
  p_name text, p_code text, p_description text, p_student_monthly_ngn numeric,
  p_tutor_per_class_ngn numeric, p_tutor_data_allowance_monthly_ngn numeric,
  p_tutor_payout_day integer
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_programme uuid;
begin
  if p_tutor_payout_day is null or p_tutor_payout_day not between 1 and 31 then
    raise exception 'Choose a monthly payout day between 1 and 31' using errcode = '23514';
  end if;
  v_programme := public.dli_admin_create_programme_with_terms(
    p_name, p_code, p_description, p_student_monthly_ngn,
    p_tutor_per_class_ngn, p_tutor_data_allowance_monthly_ngn
  );
  update public.dli_program_tutor_compensation set tutor_payout_day = p_tutor_payout_day
  where programme_id = v_programme;
  return v_programme;
end $$;
revoke all on function public.dli_admin_create_programme_with_terms(text,text,text,numeric,numeric,numeric,integer)
  from public, anon, authenticated;
grant execute on function public.dli_admin_create_programme_with_terms(text,text,text,numeric,numeric,numeric,integer)
  to authenticated;

create or replace function public.dli_my_program_tutor_compensation()
returns table (
  programme_id uuid, programme_name text, tutor_per_class_ngn numeric,
  tutor_data_allowance_monthly_ngn numeric, assignment_status text
) language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or private.current_role() is distinct from 'tutor'::public.dli_role then
    raise exception 'Tutor compensation is restricted to the assigned tutor' using errcode = '42501';
  end if;
  return query
  select p.id, p.name, terms.tutor_per_class_ngn, terms.tutor_data_allowance_monthly_ngn,
    case when terms.programme_id is null then 'Awaiting programme terms'
      when terms.tutor_payout_day is null then 'Awaiting payout schedule' else 'Terms configured' end
  from private.dli_active_tutor_programmes a
  join public.programmes p on p.id = a.programme_id and p.is_active
  left join public.dli_program_tutor_compensation terms on terms.programme_id = p.id
  where a.tutor_id = (select auth.uid())
  order by p.name;
end $$;

create function private.dli_set_verified_tutor_classes(p_cycle uuid, p_classes integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_cycle public.dli_programme_payroll_cycles%rowtype;
begin
  if v_actor is null or not coalesce(private.current_role() in ('owner', 'admin'), false) then
    raise exception 'Verifying payroll requires Finance access' using errcode = '42501';
  end if;
  select * into v_cycle from public.dli_programme_payroll_cycles where id = p_cycle for update;
  if not found or v_cycle.cancelled_at is not null or p_classes is null or p_classes not between 0 and 10000
    or exists(select 1 from public.dli_manual_tutor_payments where payout_cycle_id = p_cycle) then
    raise exception 'This payroll entry cannot be updated' using errcode = '23514';
  end if;
  update public.dli_programme_payroll_cycles set verified_classes = p_classes where id = p_cycle;
  insert into public.audit_logs(actor_id, subject_id, event_type, details)
  values(v_actor, v_cycle.tutor_id, 'tutor_payment.class_count_verified', jsonb_build_object(
    'programme_id', v_cycle.programme_id, 'payout_cycle_id', p_cycle,
    'previous_verified_classes', v_cycle.verified_classes, 'verified_classes', p_classes));
  return true;
end $$;
revoke all on function private.dli_set_verified_tutor_classes(uuid,integer)
  from public, anon, authenticated;
grant execute on function private.dli_set_verified_tutor_classes(uuid,integer) to authenticated;
create function public.dli_set_verified_tutor_classes(p_cycle uuid, p_classes integer)
returns boolean language sql security invoker set search_path = '' as $$
  select private.dli_set_verified_tutor_classes(p_cycle, p_classes);
$$;
revoke all on function public.dli_set_verified_tutor_classes(uuid,integer)
  from public, anon, authenticated;
grant execute on function public.dli_set_verified_tutor_classes(uuid,integer) to authenticated;

create or replace function private.dli_validate_manual_tutor_payment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_bank public.dli_tutor_bank_accounts%rowtype;
  v_tutor public.authorised_users%rowtype;
  v_cycle public.dli_programme_payroll_cycles%rowtype;
begin
  if auth.uid() is null or not coalesce(private.current_role() in ('owner', 'admin'), false)
    or new.submitted_by <> auth.uid() or new.status <> 'awaiting_tutor'
    or new.paid_on > (now() at time zone 'Africa/Lagos')::date
    or new.receipt_path !~ ('^'||new.id::text||'/'||new.tutor_id::text||'/[a-f0-9-]{36}[.](pdf|png|jpg)$')
    or not exists(select 1 from storage.objects o
      where o.bucket_id = 'dli-tutor-payout-proofs' and o.name = new.receipt_path
        and o.owner_id = auth.uid()::text) then
    raise exception 'Only verified manual transfer evidence can be recorded' using errcode = '42501';
  end if;
  select * into v_cycle from public.dli_programme_payroll_cycles
  where id = new.payout_cycle_id for update;
  if not found or v_cycle.tutor_id <> new.tutor_id or v_cycle.cancelled_at is not null
    or v_cycle.expected_amount_ngn is null or v_cycle.expected_amount_ngn <= 0
    or new.amount_ngn is distinct from v_cycle.expected_amount_ngn then
    raise exception 'The transfer must match an open programme payout with a verified amount' using errcode = '23514';
  end if;
  select * into v_tutor from public.authorised_users where auth_user_id = new.tutor_id;
  if not found or v_tutor.role <> 'tutor' or v_tutor.status <> 'active' then
    raise exception 'Select an active authorised tutor' using errcode = '23514';
  end if;
  select * into v_bank from public.dli_tutor_bank_accounts where tutor_id = new.tutor_id;
  if not found then raise exception 'Tutor bank details are not registered' using errcode = '23514'; end if;
  new.bank_name := v_bank.bank_name;
  new.account_name := v_bank.account_name;
  new.account_number := v_bank.account_number;
  new.submitted_at := now();
  new.tutor_responded_at := null;
  new.tutor_note := '';
  return new;
end $$;

alter publication supabase_realtime add table public.dli_programme_payroll_cycles,
  public.dli_manual_tutor_payments;

select private.dli_reconcile_all_tutor_payroll();
