-- A programme can publish its tuition before teaching rates are agreed.
alter table public.dli_program_tutor_compensation
  alter column tutor_per_class_ngn drop not null,
  alter column tutor_data_allowance_monthly_ngn drop not null,
  add constraint dli_programme_tutor_terms_complete check (
    (tutor_per_class_ngn is not null and tutor_data_allowance_monthly_ngn is not null)
    or (tutor_per_class_ngn is null and tutor_data_allowance_monthly_ngn is null and tutor_payout_day is null)
  );

create function public.dli_admin_set_programme_tuition(
  p_programme_id uuid, p_student_monthly_ngn numeric
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null or not coalesce(private.current_role() in ('admin', 'owner'), false) then
    raise exception 'Programme tuition requires finance management access' using errcode = '42501';
  end if;
  if p_student_monthly_ngn is null or p_student_monthly_ngn <= 0
    or p_student_monthly_ngn > 100000000 or p_student_monthly_ngn <> round(p_student_monthly_ngn, 2) then
    raise exception 'Enter a valid monthly tuition amount' using errcode = '23514';
  end if;
  perform 1 from public.programmes
    where id = p_programme_id and is_active and code <> 'dli-scholars-club' for share;
  if not found then
    raise exception 'Choose an active programme' using errcode = '23514';
  end if;
  insert into public.dli_program_tutor_compensation as terms (programme_id, student_monthly_ngn)
  values (p_programme_id, p_student_monthly_ngn)
  on conflict (programme_id) do update set student_monthly_ngn = excluded.student_monthly_ngn
  where terms.student_monthly_ngn is distinct from excluded.student_monthly_ngn;
end $$;

revoke all on function public.dli_admin_set_programme_tuition(uuid,numeric) from public, anon, authenticated;
grant execute on function public.dli_admin_set_programme_tuition(uuid,numeric) to authenticated;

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
  left join public.dli_program_tutor_compensation terms
    on terms.programme_id = p.id and terms.tutor_per_class_ngn is not null
  where a.tutor_id = (select auth.uid())
  order by p.name;
end $$;
