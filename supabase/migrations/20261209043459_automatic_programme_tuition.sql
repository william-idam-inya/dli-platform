-- Tuition follows each programme enrolment and uses confirmed bank evidence once.
alter table public.private_student_fees
  add column enrolment_tuition boolean not null default false,
  add column enrolment_request_id uuid unique
    references public.dli_enrollment_requests(id) on delete restrict,
  drop constraint private_student_fees_student_id_billing_month_key,
  add constraint private_student_fees_programme_month_key
    unique nulls not distinct (student_id, programme_id, billing_month),
  add constraint private_student_fees_enrolment_request_check
    check (enrolment_request_id is null or (enrolment_tuition and programme_id is not null));
create index private_student_fees_programme_idx on public.private_student_fees(programme_id);

-- Legacy fees with no programme retain their own renewal history.
alter table public.dli_tuition_renewals
  add column programme_id uuid references public.programmes(id) on delete restrict;
update public.dli_tuition_renewals r
  set programme_id = f.programme_id
  from public.private_student_fees f where f.id = r.last_fee_id;
alter table public.dli_tuition_renewals
  drop constraint dli_tuition_renewals_pkey,
  add primary key (last_fee_id),
  add constraint dli_tuition_renewals_student_programme_key
    unique nulls not distinct (student_id, programme_id);
create index dli_tuition_renewals_programme_idx on public.dli_tuition_renewals(programme_id);

revoke insert on public.private_student_fees from public, anon, authenticated;
revoke insert (student_id, billing_month, plan_label, amount_ngn, programme_id)
  on public.private_student_fees from public, anon, authenticated;
drop policy fee_insert on public.private_student_fees;

-- Authorised Finance records new tuition through programme enrolment and renewal.
create or replace function private.guard_private_fee()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  student_name text;
  active_programme_name text;
begin
  if auth.uid() is null or not coalesce(private.current_role() in ('owner', 'admin'), false) then
    raise exception 'Owner or Admin required to issue tuition' using errcode = '42501';
  end if;
  select full_name into student_name from public.authorised_users
  where auth_user_id = new.student_id and role = 'student' and status = 'active';
  if student_name is null then
    raise exception 'Select an active Student' using errcode = '23514';
  end if;
  if new.programme_id is not null then
    select name into active_programme_name from public.programmes
    where id = new.programme_id and is_active;
    if active_programme_name is null then
      raise exception 'Select an active DLI programme' using errcode = '23514';
    end if;
  end if;
  new.student_name := student_name;
  new.payment_status := 'assigned';
  return new;
end
$$;

create function private.protect_enrolment_tuition()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.enrolment_tuition then
    raise exception 'Tuition issued through a programme cannot be edited or deleted here'
      using errcode = '23514';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end
$$;
revoke all on function private.protect_enrolment_tuition() from public, anon, authenticated;
create trigger private_fee_protect_programme_tuition
  before update of student_id, programme_id, billing_month, plan_label, amount_ngn
  or delete on public.private_student_fees
  for each row execute function private.protect_enrolment_tuition();

create function private.record_tuition_credit(p_fee public.private_student_fees, p_credit date)
returns void language plpgsql security definer set search_path = '' as $$
declare
  due_on date := (p_credit + interval '1 month')::date;
begin
  update public.private_student_fees
  set payment_status = 'verified', verified_at = now(),
      period_starts_on = p_credit, next_due_on = due_on
  where id = p_fee.id;

  insert into public.dli_tuition_renewals(
    student_id, programme_id, last_fee_id, last_credit_on, next_due_on, plan_label, monthly_amount_ngn
  ) values (
    p_fee.student_id, p_fee.programme_id, p_fee.id, p_credit, due_on, p_fee.plan_label, p_fee.amount_ngn
  )
  on conflict on constraint dli_tuition_renewals_student_programme_key do update set
    last_fee_id = excluded.last_fee_id, last_credit_on = excluded.last_credit_on,
    next_due_on = excluded.next_due_on, plan_label = excluded.plan_label,
    monthly_amount_ngn = excluded.monthly_amount_ngn, updated_at = now()
  where excluded.last_credit_on >= public.dli_tuition_renewals.last_credit_on
    and public.dli_tuition_renewals.state <> 'completed';
  if not found then
    raise exception 'This payment cannot override a newer or completed tuition cycle'
      using errcode = '23514';
  end if;
end
$$;
revoke all on function private.record_tuition_credit(public.private_student_fees, date)
  from public, anon, authenticated;

create function private.issue_automatic_programme_tuition()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  paid_request public.dli_enrollment_requests%rowtype;
  fee public.private_student_fees%rowtype;
  monthly_fee numeric;
  fee_month date;
  fee_label text := left(case when length(btrim(new.programme_name)) < 3
    then new.programme_name || ' tuition' else new.programme_name end, 120);
begin
  if auth.uid() is null or not coalesce(private.current_role() in ('owner', 'admin'), false) then
    raise exception 'Owner or Admin required to issue programme tuition' using errcode = '42501';
  end if;

  if new.source = 'verified_transfer' then
    select * into paid_request from public.dli_enrollment_requests
    where id = new.request_id and student_id = new.student_id and programme_id = new.programme_id
      and status = 'approved' and bank_credit_date is not null
      and bank_credit_reference is not null and reviewed_by = auth.uid();
    if not found then
      raise exception 'An approved programme transfer is required' using errcode = '23514';
    end if;
    monthly_fee := paid_request.amount_ngn;
    fee_month := date_trunc('month', paid_request.bank_credit_date::timestamp)::date;
  else
    select student_monthly_ngn into monthly_fee from public.dli_program_tutor_compensation
    where programme_id = new.programme_id;
    if monthly_fee is null then
      raise exception 'Set the programme tuition before enrolling a student' using errcode = '23514';
    end if;
    fee_month := date_trunc('month', new.enrolled_at at time zone 'Africa/Lagos')::date;
  end if;

  insert into public.private_student_fees(
    student_id, programme_id, billing_month, plan_label, amount_ngn, enrolment_tuition
  ) values (new.student_id, new.programme_id, fee_month, fee_label, monthly_fee, true)
  on conflict on constraint private_student_fees_programme_month_key do nothing
  returning * into fee;

  if new.source = 'verified_transfer' then
    if fee.id is null then
      -- An unused matching charge can be settled with the application payment.
      -- A conflicting amount or receipt in review must keep its own history.
      select * into fee from public.private_student_fees
      where student_id = new.student_id and programme_id = new.programme_id
        and billing_month = fee_month
      for update;
      if not found or fee.amount_ngn <> monthly_fee
        or fee.payment_status not in ('assigned', 'rejected')
        or fee.enrolment_request_id is not null then
        raise exception 'An existing tuition record for this programme and month needs reconciliation'
          using errcode = '23514';
      end if;
    end if;
    update public.private_student_fees
      set enrolment_tuition = true, enrolment_request_id = paid_request.id
      where id = fee.id;
    perform private.record_tuition_credit(fee, paid_request.bank_credit_date);
    insert into public.audit_logs(actor_id, subject_id, event_type, details)
    values (auth.uid(), new.student_id, 'tuition.enrolment_payment_applied',
      jsonb_build_object('fee_id', fee.id, 'programme_id', new.programme_id, 'request_id', paid_request.id));
  elsif fee.id is null then
    -- Keep an existing agreed charge and its receipts for the same programme and month.
    update public.private_student_fees
      set enrolment_tuition = true
      where student_id = new.student_id and programme_id = new.programme_id
        and billing_month = fee_month;
  end if;
  return null;
end
$$;
revoke all on function private.issue_automatic_programme_tuition() from public, anon, authenticated;

-- Defer until the same transaction has approved the payment and activated the Student.
create constraint trigger programme_enrolment_issues_tuition
  after insert on public.dli_programme_enrolments deferrable initially deferred
  for each row when (new.source in ('manual', 'verified_transfer'))
  execute function private.issue_automatic_programme_tuition();

create or replace function private.guard_private_receipt()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  fee public.private_student_fees%rowtype;
begin
  if tg_op = 'INSERT' then
    select * into fee from public.private_student_fees where id = new.fee_id for update;
    if not found or fee.student_id is distinct from auth.uid()
      or fee.payment_status not in ('assigned', 'rejected')
      or private.current_role() is distinct from 'student'::public.dli_role then
      raise exception 'Receipt is not permitted' using errcode = '42501';
    end if;
    if new.object_path !~ ('^'||fee.id::text||'/'||auth.uid()::text||'/[a-f0-9-]{36}[.](pdf|png|jpg|jpeg)$')
      or not exists(select 1 from storage.objects
        where bucket_id = 'dli-payment-proofs' and name = new.object_path) then
      raise exception 'Upload a valid receipt before submitting' using errcode = '23514';
    end if;
    new.student_id := auth.uid();
    new.status := 'submitted';
    new.review_note := '';
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.confirmed_credit_on := null;
    update public.private_student_fees set payment_status = 'submitted' where id = fee.id;
  else
    if not coalesce(private.current_role() in ('owner', 'admin'), false)
      or old.status <> 'submitted' or new.status not in ('verified', 'rejected')
      or new.fee_id is distinct from old.fee_id or new.student_id is distinct from old.student_id
      or new.object_path is distinct from old.object_path or new.submitted_at is distinct from old.submitted_at then
      raise exception 'Invalid receipt review' using errcode = '42501';
    end if;
    select * into fee from public.private_student_fees where id = old.fee_id for update;
    if not found or fee.payment_status <> 'submitted' then
      raise exception 'Fee is not awaiting review' using errcode = '23514';
    end if;
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
    if new.status = 'verified' then
      if new.confirmed_credit_on is null
        or new.confirmed_credit_on > (now() at time zone 'Africa/Lagos')::date
        or new.confirmed_credit_on < fee.created_at::date - interval '120 days' then
        raise exception 'Enter the actual bank credit date' using errcode = '23514';
      end if;
      perform private.record_tuition_credit(fee, new.confirmed_credit_on);
    else
      new.confirmed_credit_on := null;
      update public.private_student_fees
        set payment_status = 'rejected', verified_at = null, period_starts_on = null, next_due_on = null
        where id = fee.id;
    end if;
  end if;
  return new;
end
$$;

create function public.dli_issue_tuition_renewal(p_last_fee_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  renewal public.dli_tuition_renewals%rowtype;
  fee_id uuid;
  fee_month date;
begin
  if auth.uid() is null or not coalesce(private.current_role() in ('owner', 'admin'), false) then
    raise exception 'Only Owner or Admin may issue a tuition renewal' using errcode = '42501';
  end if;
  select * into renewal from public.dli_tuition_renewals
  where last_fee_id = p_last_fee_id and state = 'active';
  if not found then
    raise exception 'An active tuition renewal is required' using errcode = '23514';
  end if;

  fee_month := date_trunc('month', renewal.next_due_on::timestamp)::date;
  insert into public.private_student_fees(
    student_id, programme_id, billing_month, plan_label, amount_ngn, enrolment_tuition
  ) values (renewal.student_id, renewal.programme_id, fee_month, renewal.plan_label,
    renewal.monthly_amount_ngn, true)
  on conflict on constraint private_student_fees_programme_month_key do nothing
  returning id into fee_id;
  if fee_id is null then
    select id into fee_id from public.private_student_fees
    where student_id = renewal.student_id and programme_id is not distinct from renewal.programme_id
      and billing_month = fee_month;
  end if;
  return fee_id;
end
$$;
revoke all on function public.dli_issue_tuition_renewal(uuid) from public, anon, authenticated;
grant execute on function public.dli_issue_tuition_renewal(uuid) to authenticated;
