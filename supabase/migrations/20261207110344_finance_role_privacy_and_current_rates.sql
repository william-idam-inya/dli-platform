-- Current rates are split by audience so student and tutor sessions cannot
-- retrieve each other's compensation terms from the Supabase API.
create table public.dli_current_finance_rates (
  audience_role text primary key check (audience_role in ('student','tutor')),
  plan_code text,
  plan_label text,
  student_monthly_ngn numeric(12,2),
  tutor_per_class_ngn numeric(12,2),
  tutor_data_allowance_monthly_ngn numeric(12,2),
  updated_at timestamptz not null default now(),
  constraint dli_current_finance_rates_audience_values check (
    (audience_role='student' and plan_code='dli_online_comprehensive'
      and plan_label is not null and student_monthly_ngn is not null
      and student_monthly_ngn>=0
      and tutor_per_class_ngn is null and tutor_data_allowance_monthly_ngn is null)
    or
    (audience_role='tutor' and plan_code is null and plan_label is null
      and student_monthly_ngn is null and tutor_per_class_ngn is not null
      and tutor_per_class_ngn>=0 and tutor_data_allowance_monthly_ngn is not null
      and tutor_data_allowance_monthly_ngn>=0)
  )
);
alter table public.dli_current_finance_rates enable row level security;
revoke all on public.dli_current_finance_rates from public,anon,authenticated;
grant select on public.dli_current_finance_rates to authenticated;
create policy dli_current_finance_rates_role_read
  on public.dli_current_finance_rates for select to authenticated
  using (
    private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
    or audience_role=private.current_role()::text
  );
insert into public.dli_current_finance_rates
  (audience_role,plan_code,plan_label,student_monthly_ngn,
   tutor_per_class_ngn,tutor_data_allowance_monthly_ngn)
values
  ('student','dli_online_comprehensive',
   'DLI-ONLINE Comprehensive JAMB / WAEC / NECO Tutorial',7000,null,null),
  ('tutor',null,null,null,5000,2000);

-- The legacy plan table is retained for audit/history. It is read-only and
-- unavailable to students, tutors, and assistant admins.
drop policy if exists dli_paid_plan_finance_read on public.dli_paid_plan_settings;
drop policy if exists dli_paid_plan_owner_admin_update on public.dli_paid_plan_settings;
drop policy if exists dli_paid_plan_revision_owner_admin_read on public.dli_paid_plan_revisions;
create policy dli_paid_plan_owner_admin_history_read
  on public.dli_paid_plan_settings for select to authenticated
  using (private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role));
create policy dli_paid_plan_revision_owner_admin_history_read
  on public.dli_paid_plan_revisions for select to authenticated
  using (private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role));
revoke insert,update,delete on public.dli_paid_plan_settings,public.dli_paid_plan_revisions
  from public,anon,authenticated;

-- Assistant admins keep student payment-review access but lose broad finance,
-- tutor compensation, bank, payroll, and proposal access.
drop policy if exists payroll_overrides_finance_read on public.dli_payroll_overrides;
create policy payroll_overrides_finance_read
  on public.dli_payroll_overrides for select to authenticated
  using (private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role));
drop policy if exists payroll_confirmations_finance_read on public.dli_payroll_paid_cycles;
create policy payroll_confirmations_finance_read
  on public.dli_payroll_paid_cycles for select to authenticated
  using (private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role));

drop policy if exists dli_tutor_terms_read on public.dli_tutor_pay_terms;
drop policy if exists dli_tutor_terms_insert on public.dli_tutor_pay_terms;
drop policy if exists dli_tutor_terms_update on public.dli_tutor_pay_terms;
create policy dli_tutor_terms_owner_admin_history_read
  on public.dli_tutor_pay_terms for select to authenticated
  using (private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role));
revoke insert,update,delete on public.dli_tutor_pay_terms from public,anon,authenticated;

drop policy if exists tutor_bank_read on public.dli_tutor_bank_accounts;
create policy tutor_bank_read on public.dli_tutor_bank_accounts
  for select to authenticated using (
    private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
    or (private.current_role()='tutor'::public.dli_role and tutor_id=auth.uid())
  );

drop policy if exists payout_receipt_read on public.dli_tutor_payout_proofs;
create policy payout_receipt_read on public.dli_tutor_payout_proofs
  for select to authenticated using (
    private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
    or (private.current_role()='tutor'::public.dli_role and tutor_id=auth.uid())
  );
drop policy if exists payout_receipt_submit on public.dli_tutor_payout_proofs;
create policy payout_receipt_submit on public.dli_tutor_payout_proofs
  for insert to authenticated with check (
    private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
    and submitted_by=auth.uid() and status='awaiting_tutor'
  );
-- Historical payroll forecasts carried unapproved monthly amounts and due
-- dates. Keep records for audit, but don't expose forecast fields to clients.
revoke all on public.dli_tutor_payout_proofs from public,anon,authenticated;
grant select (
  id,tutor_id,amount_ngn,paid_on,transfer_reference,receipt_path,submitted_by,
  bank_name,account_name,account_number,status,submitted_at,
  tutor_responded_at,tutor_note
) on public.dli_tutor_payout_proofs to authenticated;
revoke all on public.dli_payroll_paid_cycles from public,anon,authenticated;
grant select (
  id,tutor_id,amount_ngn,confirmed_on,transfer_reference,confirmed_by,confirmed_at
) on public.dli_payroll_paid_cycles to authenticated;

drop policy if exists dli_payout_storage_upload on storage.objects;
create policy dli_payout_storage_upload on storage.objects for insert to authenticated
with check (
  bucket_id='dli-tutor-payout-proofs'
  and private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
  and owner_id=auth.uid()::text
  and split_part(name,'/',2)=auth.uid()::text
  and name ~ ('^[a-f0-9-]{36}/'||auth.uid()::text||'/[a-f0-9-]{36}[.](pdf|png|jpg)$')
  and exists(
    select 1 from public.dli_tutor_bank_accounts b
    join public.authorised_users u on u.auth_user_id=b.tutor_id
    where b.tutor_id::text=split_part(storage.objects.name,'/',1)
      and u.role='tutor'::public.dli_role and u.status='active'::public.dli_account_status
  )
);
drop policy if exists dli_payout_storage_read on storage.objects;
create policy dli_payout_storage_read on storage.objects for select to authenticated
using (
  bucket_id='dli-tutor-payout-proofs'
  and storage.allow_any_operation(array['object.get_authenticated','object.get_authenticated_info'])
  and exists(
    select 1 from public.dli_tutor_payout_proofs p
    where p.receipt_path=storage.objects.name
      and (
        private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
        or (private.current_role()='tutor'::public.dli_role and p.tutor_id=auth.uid())
      )
  )
);
drop policy if exists dli_payout_orphan_read on storage.objects;
create policy dli_payout_orphan_read on storage.objects for select to authenticated using (
  bucket_id='dli-tutor-payout-proofs' and owner_id=auth.uid()::text
  and private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
  and not exists(select 1 from public.dli_tutor_payout_proofs p where p.receipt_path=storage.objects.name)
  and storage.allow_any_operation(array['object.get_authenticated','object.get_authenticated_info','object.delete'])
);
drop policy if exists dli_payout_orphan_delete on storage.objects;
create policy dli_payout_orphan_delete on storage.objects for delete to authenticated using (
  bucket_id='dli-tutor-payout-proofs' and owner_id=auth.uid()::text
  and private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
  and not exists(select 1 from public.dli_tutor_payout_proofs p where p.receipt_path=storage.objects.name)
);

drop policy if exists finance_policy_proposals_read_scoped on public.finance_policy_proposals;
drop policy if exists finance_policy_proposals_insert_scoped on public.finance_policy_proposals;
create policy finance_policy_proposals_read_scoped on public.finance_policy_proposals
  for select to authenticated
  using (private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role));
create policy finance_policy_proposals_insert_scoped on public.finance_policy_proposals
  for insert to authenticated with check (
    proposed_by=auth.uid() and status='pending_approval'
    and private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
  );
drop policy if exists finance_reviews_read_scoped on public.finance_proposal_reviews;
drop policy if exists finance_reviews_write_scoped on public.finance_proposal_reviews;
create policy finance_reviews_read_scoped on public.finance_proposal_reviews
  for select to authenticated
  using (private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role));
create policy finance_reviews_write_scoped on public.finance_proposal_reviews
  for insert to authenticated with check (
    reviewer_id=auth.uid()
    and (
      (review_action in ('comment','request_revision','recommend_founder_review')
        and private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role))
      or
      (review_action in ('founder_shortlist_for_drafting','founder_request_revision','founder_not_supported')
        and private.current_role()='owner'::public.dli_role)
    )
  );

-- Bank instructions are visible to an eligible student only for that student's
-- own active request/fee. Only Owner/Admin can view or manage the institution account.
drop policy if exists bank_read on public.private_bank_details;
drop policy if exists dli_upgrade_bank_read on public.private_bank_details;
drop policy if exists bank_insert on public.private_bank_details;
drop policy if exists bank_update on public.private_bank_details;
create policy bank_read on public.private_bank_details for select to authenticated
using (
  private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
  or (
    is_active and private.current_role()='student'::public.dli_role
    and (
      exists(select 1 from public.private_student_fees f where f.student_id=auth.uid())
      or exists(select 1 from public.dli_enrollment_requests r
        where r.student_id=auth.uid() and r.status in ('awaiting_payment','submitted','rejected'))
    )
  )
);
create policy bank_insert on public.private_bank_details for insert to authenticated
with check (private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role));
create policy bank_update on public.private_bank_details for update to authenticated
using (private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role))
with check (private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role));

-- The authoritative application amount comes from the role-scoped current rate.
create or replace function private.dli_enrolment_apply_v2(
  p_plan text,p_programme uuid,p_level uuid,p_subjects uuid[]
) returns uuid
language plpgsql security definer set search_path='' as $$
declare v_id uuid;v_price numeric;
begin
 if auth.uid() is null or private.current_role()<>'student'::public.dli_role then
  raise exception 'Active Student required' using errcode='42501';
 end if;
 if private.dli_is_paid(auth.uid()) then
  raise exception 'Paid access is already active' using errcode='23514';
 end if;
 if p_plan<>'dli_online_comprehensive' then
  raise exception 'Only the current DLI-ONLINE comprehensive tutorial plan is open for new applications'
   using errcode='23514';
 end if;
 select student_monthly_ngn into v_price from public.dli_current_finance_rates
  where audience_role='student' and plan_code=p_plan;
 if v_price is null then
  raise exception 'Current student finance rate is unavailable' using errcode='55000';
 end if;
 if exists(select 1 from public.dli_enrollment_requests
   where student_id=auth.uid() and status in ('awaiting_payment','submitted','approved')) then
  raise exception 'An application is already active' using errcode='23505';
 end if;
 insert into public.dli_enrollment_requests
   (student_id,plan_code,programme_id,academic_level_id,subject_ids,amount_ngn)
 values(auth.uid(),p_plan,p_programme,p_level,p_subjects,v_price)
 returning id into v_id;
 insert into public.audit_logs(actor_id,subject_id,event_type,details)
 values(auth.uid(),auth.uid(),'enrolment.requested',
   jsonb_build_object('request_id',v_id,'plan_code',p_plan,
     'programme_id',p_programme,'academic_level_id',p_level));
 return v_id;
end
$$;

-- Tutor confirmation stays manual and records only the actual transfer status.
-- It no longer creates a generated monthly payroll cycle or a derived due date.
create or replace function private.dli_tutor_acknowledge_payout(
  p_payout uuid,p_confirm boolean,p_note text default ''
) returns boolean
language plpgsql security definer set search_path='' as $$
declare p public.dli_tutor_payout_proofs%rowtype;
begin
 if auth.uid() is null or private.current_role()<>'tutor'::public.dli_role
   or p_confirm is null or length(coalesce(p_note,''))>500 then
  raise exception 'Verified tutor acknowledgement required' using errcode='42501';
 end if;
 select * into p from public.dli_tutor_payout_proofs where id=p_payout for update;
 if not found or p.tutor_id<>auth.uid() or p.status<>'awaiting_tutor' then
  raise exception 'Only your pending payment can be acknowledged' using errcode='42501';
 end if;
 if not p_confirm and length(btrim(coalesce(p_note,'')))<5 then
  raise exception 'Please describe why the transfer is disputed' using errcode='23514';
 end if;
 update public.dli_tutor_payout_proofs
 set status=case when p_confirm then 'confirmed' else 'disputed' end,
     tutor_responded_at=now(),tutor_note=coalesce(p_note,'')
 where id=p_payout;
 insert into public.audit_logs(actor_id,subject_id,event_type,details)
 values(auth.uid(),p.tutor_id,
   case when p_confirm then 'payroll.tutor_confirmed' else 'payroll.tutor_disputed' end,
   jsonb_build_object('receipt_id',p.id,'confirmed',p_confirm));
 return true;
end
$$;

-- Retire salary forecasts built from unapproved legacy rates and dates. Keep
-- the archived tables and records intact for Owner/Admin audit access.
revoke all on function public.dli_payroll_snapshot(date),
  public.dli_payroll_history(date),
  public.dli_payroll_override(text,numeric,text),
  public.dli_payroll_mark_paid(text,integer,date,text)
  from public,anon,authenticated;
revoke all on function private.dli_payroll_snapshot_impl(date),
  private.dli_payroll_history_impl(date),
  private.dli_set_payroll_override(text,numeric,text),
  private.dli_confirm_payroll(text,integer,date,text),
  private.dli_cycle_due(date,integer)
  from public,anon,authenticated;
revoke all on function private.dli_tutor_acknowledge_payout(uuid,boolean,text)
  from public,anon;
grant execute on function private.dli_tutor_acknowledge_payout(uuid,boolean,text)
  to authenticated;
revoke all on function public.dli_tutor_acknowledge_payout(uuid,boolean,text)
  from public,anon;
grant execute on function public.dli_tutor_acknowledge_payout(uuid,boolean,text)
  to authenticated;
revoke all on table private.dli_payroll_live_engagements from public,anon,authenticated;

-- New manual transfer records capture only an actual transfer: no forecast
-- amount, monthly cycle, or calculated due date is created.
create table public.dli_manual_tutor_payments (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references auth.users(id),
  amount_ngn numeric(14,2) not null check (amount_ngn>0 and amount_ngn<=100000000),
  paid_on date not null,
  transfer_reference text not null check (length(btrim(transfer_reference)) between 6 and 120),
  receipt_path text not null unique,
  bank_name text not null,
  account_name text not null,
  account_number text not null,
  submitted_by uuid not null references auth.users(id),
  status text not null default 'awaiting_tutor'
    check (status in ('awaiting_tutor','confirmed','disputed')),
  submitted_at timestamptz not null default now(),
  tutor_responded_at timestamptz,
  tutor_note text not null default '' check (length(tutor_note)<=500)
);
create index dli_manual_tutor_payments_tutor_status
  on public.dli_manual_tutor_payments(tutor_id,status,submitted_at desc);
alter table public.dli_manual_tutor_payments enable row level security;
revoke all on public.dli_manual_tutor_payments from public,anon,authenticated;
grant select,insert on public.dli_manual_tutor_payments to authenticated;
create policy dli_manual_tutor_payment_read
  on public.dli_manual_tutor_payments for select to authenticated
  using (
    private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
    or (private.current_role()='tutor'::public.dli_role and tutor_id=auth.uid())
  );
create policy dli_manual_tutor_payment_insert
  on public.dli_manual_tutor_payments for insert to authenticated
  with check (
    private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
    and submitted_by=auth.uid() and status='awaiting_tutor'
  );

create function private.dli_validate_manual_tutor_payment()
returns trigger language plpgsql security definer set search_path='' as $$
declare b public.dli_tutor_bank_accounts%rowtype;u public.authorised_users%rowtype;
begin
 if auth.uid() is null or private.current_role() not in
   ('owner'::public.dli_role,'admin'::public.dli_role)
   or new.submitted_by<>auth.uid() or new.status<>'awaiting_tutor'
   or new.paid_on>current_date
   or new.receipt_path !~ ('^'||new.id::text||'/'||new.tutor_id::text||'/[a-f0-9-]{36}[.](pdf|png|jpg)$')
   or not exists(select 1 from storage.objects o
     where o.bucket_id='dli-tutor-payout-proofs' and o.name=new.receipt_path) then
  raise exception 'Only verified manual transfer evidence can be recorded' using errcode='42501';
 end if;
 select * into u from public.authorised_users where auth_user_id=new.tutor_id;
 if not found or u.role<>'tutor'::public.dli_role or u.status<>'active'::public.dli_account_status then
  raise exception 'Select an active authorised Tutor' using errcode='23514';
 end if;
 select * into b from public.dli_tutor_bank_accounts where tutor_id=new.tutor_id;
 if not found then raise exception 'Tutor bank details are not registered' using errcode='23514';end if;
 new.bank_name:=b.bank_name;
 new.account_name:=b.account_name;
 new.account_number:=b.account_number;
 new.submitted_at:=now();
 new.tutor_responded_at:=null;
 new.tutor_note:='';
 return new;
end
$$;
create trigger dli_manual_tutor_payment_guard
  before insert on public.dli_manual_tutor_payments
  for each row execute function private.dli_validate_manual_tutor_payment();
revoke all on function private.dli_validate_manual_tutor_payment() from public,anon,authenticated;

create function private.dli_audit_manual_tutor_payment()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.audit_logs(actor_id,subject_id,event_type,details)
 values(new.submitted_by,new.tutor_id,'tutor_payment.manual_transfer_recorded',
   jsonb_build_object('payment_id',new.id,'amount_ngn',new.amount_ngn,'paid_on',new.paid_on));
 return new;
end
$$;
create trigger dli_manual_tutor_payment_audit
  after insert on public.dli_manual_tutor_payments
  for each row execute function private.dli_audit_manual_tutor_payment();
revoke all on function private.dli_audit_manual_tutor_payment() from public,anon,authenticated;

create policy dli_manual_payout_storage_upload on storage.objects
  for insert to authenticated with check (
    bucket_id='dli-tutor-payout-proofs'
    and private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
    and owner_id=auth.uid()::text
    and name ~ ('^[a-f0-9-]{36}/[a-f0-9-]{36}/[a-f0-9-]{36}[.](pdf|png|jpg)$')
  );
create policy dli_manual_payout_storage_read on storage.objects
  for select to authenticated using (
    bucket_id='dli-tutor-payout-proofs'
    and storage.allow_any_operation(array['object.get_authenticated','object.get_authenticated_info'])
    and exists(select 1 from public.dli_manual_tutor_payments p
      where p.receipt_path=storage.objects.name
        and (private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
          or (private.current_role()='tutor'::public.dli_role and p.tutor_id=auth.uid())))
  );
create policy dli_manual_payout_orphan_read on storage.objects
  for select to authenticated using (
    bucket_id='dli-tutor-payout-proofs' and owner_id=auth.uid()::text
    and private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
    and not exists(select 1 from public.dli_manual_tutor_payments p where p.receipt_path=storage.objects.name)
    and storage.allow_any_operation(array['object.get_authenticated','object.get_authenticated_info','object.delete'])
  );
create policy dli_manual_payout_orphan_delete on storage.objects
  for delete to authenticated using (
    bucket_id='dli-tutor-payout-proofs' and owner_id=auth.uid()::text
    and private.current_role() in ('owner'::public.dli_role,'admin'::public.dli_role)
    and not exists(select 1 from public.dli_manual_tutor_payments p where p.receipt_path=storage.objects.name)
  );

create function private.dli_tutor_acknowledge_manual_payment(
  p_payment uuid,p_confirm boolean,p_note text default ''
) returns boolean language plpgsql security definer set search_path='' as $$
declare p public.dli_manual_tutor_payments%rowtype;
begin
 if auth.uid() is null or private.current_role()<>'tutor'::public.dli_role
   or p_confirm is null or length(coalesce(p_note,''))>500 then
  raise exception 'Verified tutor acknowledgement required' using errcode='42501';
 end if;
 select * into p from public.dli_manual_tutor_payments where id=p_payment for update;
 if not found or p.tutor_id<>auth.uid() or p.status<>'awaiting_tutor' then
  raise exception 'Only your pending transfer can be acknowledged' using errcode='42501';
 end if;
 if not p_confirm and length(btrim(coalesce(p_note,'')))<5 then
  raise exception 'Please describe why the transfer is disputed' using errcode='23514';
 end if;
 update public.dli_manual_tutor_payments
 set status=case when p_confirm then 'confirmed' else 'disputed' end,
   tutor_responded_at=now(),tutor_note=coalesce(p_note,'')
 where id=p_payment;
 insert into public.audit_logs(actor_id,subject_id,event_type,details)
 values(auth.uid(),p.tutor_id,
   case when p_confirm then 'tutor_payment.confirmed' else 'tutor_payment.disputed' end,
   jsonb_build_object('payment_id',p.id,'confirmed',p_confirm));
 return true;
end
$$;
revoke all on function private.dli_tutor_acknowledge_manual_payment(uuid,boolean,text) from public,anon,authenticated;
grant execute on function private.dli_tutor_acknowledge_manual_payment(uuid,boolean,text) to authenticated;
create function public.dli_tutor_acknowledge_manual_payment(
  p_payment uuid,p_confirm boolean,p_note text default ''
) returns boolean language sql security invoker set search_path='' as $$
 select private.dli_tutor_acknowledge_manual_payment(p_payment,p_confirm,p_note)
$$;
revoke all on function public.dli_tutor_acknowledge_manual_payment(uuid,boolean,text) from public,anon;
grant execute on function public.dli_tutor_acknowledge_manual_payment(uuid,boolean,text) to authenticated;

