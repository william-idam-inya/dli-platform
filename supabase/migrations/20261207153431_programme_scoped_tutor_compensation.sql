-- Programme-specific tutor terms are visible to the assigned tutor as soon as
-- an active teaching-class assignment is saved. This records terms only; it
-- does not calculate class counts, amounts owed, or trigger a transfer.
create table public.dli_program_tutor_compensation (
  programme_id uuid primary key references public.programmes(id) on delete restrict,
  tutor_per_class_ngn numeric(12,2) not null
    check (tutor_per_class_ngn > 0 and tutor_per_class_ngn <= 100000000),
  tutor_data_allowance_monthly_ngn numeric(12,2) not null
    check (tutor_data_allowance_monthly_ngn >= 0 and tutor_data_allowance_monthly_ngn <= 100000000),
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now()
);

alter table public.dli_program_tutor_compensation enable row level security;
revoke all on public.dli_program_tutor_compensation from public, anon, authenticated;
grant select, insert, update on public.dli_program_tutor_compensation to authenticated;

create policy dli_program_tutor_compensation_admin_read
  on public.dli_program_tutor_compensation for select to authenticated
  using (private.current_role() in ('owner'::public.dli_role, 'admin'::public.dli_role));
create policy dli_program_tutor_compensation_admin_insert
  on public.dli_program_tutor_compensation for insert to authenticated
  with check (private.current_role() in ('owner'::public.dli_role, 'admin'::public.dli_role));
create policy dli_program_tutor_compensation_admin_update
  on public.dli_program_tutor_compensation for update to authenticated
  using (private.current_role() in ('owner'::public.dli_role, 'admin'::public.dli_role))
  with check (private.current_role() in ('owner'::public.dli_role, 'admin'::public.dli_role));

create function private.guard_dli_program_tutor_compensation()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or private.current_role() not in
    ('owner'::public.dli_role, 'admin'::public.dli_role) then
    raise exception 'Programme compensation changes require Owner/Admin access'
      using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.programme_id <> old.programme_id then
    raise exception 'Programme compensation cannot be moved to another programme'
      using errcode = '42501';
  end if;
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end $$;
create trigger dli_program_tutor_compensation_guard
  before insert or update on public.dli_program_tutor_compensation
  for each row execute function private.guard_dli_program_tutor_compensation();

create function private.audit_dli_program_tutor_compensation()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_logs(actor_id, event_type, details)
  values (
    auth.uid(),
    'finance.programme_tutor_terms_changed',
    jsonb_build_object(
      'programme_id', new.programme_id,
      'previous_tutor_per_class_ngn', case when tg_op = 'UPDATE' then old.tutor_per_class_ngn else null end,
      'tutor_per_class_ngn', new.tutor_per_class_ngn,
      'previous_tutor_data_allowance_monthly_ngn', case when tg_op = 'UPDATE' then old.tutor_data_allowance_monthly_ngn else null end,
      'tutor_data_allowance_monthly_ngn', new.tutor_data_allowance_monthly_ngn
    )
  );
  return new;
end $$;
create trigger dli_program_tutor_compensation_audit
  after insert or update on public.dli_program_tutor_compensation
  for each row execute function private.audit_dli_program_tutor_compensation();
revoke all on function private.guard_dli_program_tutor_compensation(),
  private.audit_dli_program_tutor_compensation() from public, anon, authenticated;

-- A tutor may call this endpoint for their own account only. It returns no
-- student fee, student identity, other tutor, or programme-wide finance data.
create function public.dli_my_program_tutor_compensation()
returns table (
  programme_id uuid,
  programme_name text,
  tutor_per_class_ngn numeric,
  tutor_data_allowance_monthly_ngn numeric,
  assignment_status text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or private.current_role() <> 'tutor'::public.dli_role then
    raise exception 'Tutor compensation is restricted to the assigned tutor'
      using errcode = '42501';
  end if;

  return query
  select p.id,
    p.name,
    terms.tutor_per_class_ngn,
    terms.tutor_data_allowance_monthly_ngn,
    case when terms.programme_id is null then 'Awaiting programme terms'
      else 'Terms configured' end
  from public.teaching_classes c
  join public.programmes p on p.id = c.programme_id
  left join public.dli_class_co_tutors co
    on co.class_id = c.id and co.tutor_id = auth.uid() and co.is_active
  left join public.dli_program_tutor_compensation terms on terms.programme_id = p.id
  where c.state in ('draft', 'published')
    and (c.tutor_id = auth.uid() or co.tutor_id is not null)
  group by p.id, p.name, terms.programme_id,
    terms.tutor_per_class_ngn, terms.tutor_data_allowance_monthly_ngn
  order by p.name;
end $$;
revoke all on function public.dli_my_program_tutor_compensation() from public, anon;
grant execute on function public.dli_my_program_tutor_compensation() to authenticated;
