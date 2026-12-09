-- Q95: allow careful edits to an assigned monthly fee before payment evidence
-- is submitted. Verified or otherwise linked financial history is immutable.
alter table public.private_student_fees
  add column if not exists programme_id uuid references public.programmes(id) on delete restrict;
grant insert(programme_id) on public.private_student_fees to authenticated;

create or replace function private.guard_private_fee()
returns trigger language plpgsql security definer set search_path = '' as $q95_guard$
declare
  student_name text;
  programme_name text;
begin
  if auth.uid() is null or coalesce(private.current_role() not in
    ('owner'::public.dli_role,'admin'::public.dli_role),true) then
    raise exception 'Only an active Owner or Admin may assign a private fee' using errcode='42501';
  end if;
  select full_name into student_name from public.authorised_users
    where auth_user_id=new.student_id and role='student'::public.dli_role
      and status='active'::public.dli_account_status;
  if student_name is null then raise exception 'Select an active Student' using errcode='23514'; end if;
  if new.programme_id is not null then
    select name into programme_name from public.programmes where id=new.programme_id and is_active;
    if programme_name is null then raise exception 'Select an active DLI programme' using errcode='23514'; end if;
    new.plan_label:=programme_name;
  end if;
  new.student_name:=student_name;
  new.payment_status:='assigned';
  return new;
end;
$q95_guard$;

-- Assistant Admins continue to handle student enrolment applications through
-- their specific review flow, but do not receive broad private tuition finance.
drop policy if exists fee_read on public.private_student_fees;
create policy fee_read on public.private_student_fees for select to authenticated using(
  private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
  or (private.current_role()='student'::public.dli_role and student_id=auth.uid())
);
drop policy if exists fee_insert on public.private_student_fees;
create policy fee_insert on public.private_student_fees for insert to authenticated with check(
  private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
  and payment_status='assigned'
);
drop policy if exists receipt_read on public.private_payment_receipts;
create policy receipt_read on public.private_payment_receipts for select to authenticated using(
  private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
  or (private.current_role()='student'::public.dli_role and student_id=auth.uid())
);
drop policy if exists receipt_review on public.private_payment_receipts;
create policy receipt_review on public.private_payment_receipts for update to authenticated
  using(private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role))
  with check(private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role));
drop policy if exists dli_tuition_read on public.dli_tuition_renewals;
create policy dli_tuition_read on public.dli_tuition_renewals for select to authenticated using(
  private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
  or (private.current_role()='student'::public.dli_role and student_id=auth.uid())
);
drop policy if exists dli_tuition_staff_update on public.dli_tuition_renewals;
create policy dli_tuition_staff_update on public.dli_tuition_renewals for update to authenticated
  using(private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role))
  with check(private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role));

create or replace function public.dli_admin_update_assigned_student_fee(
  p_fee_id uuid,
  p_programme_id uuid,
  p_billing_month date,
  p_amount_ngn numeric
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $q95_update$
declare
  fee public.private_student_fees%rowtype;
  programme_name text;
begin
  if auth.uid() is null or coalesce(private.current_role() not in
    ('owner'::public.dli_role, 'admin'::public.dli_role),true) then
    raise exception 'Assigned fee update is not permitted' using errcode = '42501';
  end if;
  if p_fee_id is null or p_programme_id is null or
     p_billing_month is null or p_billing_month <> date_trunc('month',p_billing_month)::date or
     p_amount_ngn is null or p_amount_ngn <= 0 or p_amount_ngn > 100000000 then
    raise exception 'Assigned fee details are not valid' using errcode = '22023';
  end if;
  select name into programme_name from public.programmes where id=p_programme_id and is_active;
  if programme_name is null then raise exception 'Select an active DLI programme' using errcode='23514'; end if;

  select * into fee from public.private_student_fees where id=p_fee_id for update;
  if not found then raise exception 'Assigned fee not found' using errcode = 'P0002'; end if;
  if fee.payment_status <> 'assigned' or
     exists(select 1 from public.private_payment_receipts r where r.fee_id=fee.id) or
     exists(select 1 from public.dli_tuition_renewals t where t.last_fee_id=fee.id) then
    raise exception 'This fee has payment or renewal history and cannot be edited' using errcode = '23514';
  end if;

  update public.private_student_fees
    set programme_id=p_programme_id,plan_label=programme_name,
      billing_month=p_billing_month,amount_ngn=p_amount_ngn
    where id=fee.id;
  insert into public.audit_logs(actor_id,subject_id,event_type,details)
  values(auth.uid(),fee.student_id,'assigned_student_fee_updated',jsonb_build_object(
    'old_plan_label',fee.plan_label,'new_plan_label',programme_name,
    'old_billing_month',fee.billing_month,'new_billing_month',p_billing_month,
    'old_amount_ngn',fee.amount_ngn,'new_amount_ngn',p_amount_ngn,
    'programme_id',p_programme_id));
  return jsonb_build_object('updated',true);
end;
$q95_update$;

create or replace function public.dli_admin_delete_unpaid_student_fee(
  p_fee_id uuid,
  p_reason text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $q95_delete$
declare
  fee public.private_student_fees%rowtype;
  clean_reason text := btrim(coalesce(p_reason,''));
begin
  if auth.uid() is null or coalesce(private.current_role() not in
    ('owner'::public.dli_role, 'admin'::public.dli_role),true) then
    raise exception 'Assigned fee deletion is not permitted' using errcode = '42501';
  end if;
  if p_fee_id is null or char_length(clean_reason) not between 12 and 500 then
    raise exception 'A valid fee and deletion reason are required' using errcode = '22023';
  end if;

  select * into fee from public.private_student_fees where id=p_fee_id for update;
  if not found then raise exception 'Assigned fee not found' using errcode = 'P0002'; end if;
  if fee.payment_status <> 'assigned' or
     exists(select 1 from public.private_payment_receipts r where r.fee_id=fee.id) or
     exists(select 1 from public.dli_tuition_renewals t where t.last_fee_id=fee.id) then
    raise exception 'This fee has payment or renewal history and cannot be deleted' using errcode = '23514';
  end if;

  delete from public.private_student_fees where id=fee.id;
  insert into public.audit_logs(actor_id,subject_id,event_type,details)
  values(auth.uid(),fee.student_id,'assigned_student_fee_permanently_deleted',jsonb_build_object(
    'plan_label',fee.plan_label,'billing_month',fee.billing_month,
    'amount_ngn',fee.amount_ngn,'reason',clean_reason));
  return jsonb_build_object('deleted',true);
end;
$q95_delete$;

revoke all on function public.dli_admin_update_assigned_student_fee(uuid,uuid,date,numeric)
  from public,anon,authenticated;
grant execute on function public.dli_admin_update_assigned_student_fee(uuid,uuid,date,numeric)
  to authenticated;
revoke all on function public.dli_admin_delete_unpaid_student_fee(uuid,text)
  from public,anon,authenticated;
grant execute on function public.dli_admin_delete_unpaid_student_fee(uuid,text)
  to authenticated;
comment on function public.dli_admin_update_assigned_student_fee(uuid,uuid,date,numeric)
  is 'Owner/Admin-only edits to an unpaid assigned monthly student fee and its active programme; submitted or verified payment history cannot be changed.';
comment on function public.dli_admin_delete_unpaid_student_fee(uuid,text)
  is 'Owner/Admin-only permanent removal of an unpaid assigned student fee with no receipt or renewal history; audited.';
