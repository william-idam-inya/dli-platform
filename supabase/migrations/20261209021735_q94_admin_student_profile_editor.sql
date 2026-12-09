-- Q94: audited profile editing for Student accounts. Account status, finance
-- terms, access entitlements, and teaching assignments remain separate flows.
create or replace function public.dli_admin_update_student_profile(
  p_user_id uuid,
  p_full_name text,
  p_school_name text,
  p_school_class text,
  p_academic_interest text,
  p_country text,
  p_state_name text,
  p_city text
) returns boolean
language plpgsql
security definer
set search_path = ''
as $q94$
declare
  actor_role public.dli_role;
  clean_name text := btrim(coalesce(p_full_name, ''));
  clean_school text := btrim(coalesce(p_school_name, ''));
  clean_class text := btrim(coalesce(p_school_class, ''));
  clean_interest text := btrim(coalesce(p_academic_interest, ''));
  clean_country text := btrim(coalesce(p_country, ''));
  clean_state text := btrim(coalesce(p_state_name, ''));
  clean_city text := btrim(coalesce(p_city, ''));
begin
  actor_role := private.current_role();
  if auth.uid() is null or actor_role is null or
     actor_role not in ('owner'::public.dli_role, 'admin'::public.dli_role) then
    raise exception 'Student profile update is not permitted' using errcode = '42501';
  end if;
  if p_user_id is null or char_length(clean_name) not between 2 and 160 or
     char_length(clean_school) > 180 or char_length(clean_class) > 80 or
     char_length(clean_interest) > 220 or char_length(clean_country) > 100 or
     char_length(clean_state) > 120 or char_length(clean_city) > 120 or
     (clean_country = '' and clean_state <> '') or
     (clean_state = '' and clean_city <> '') then
    raise exception 'Student profile fields are not valid' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.authorised_users
    where auth_user_id = p_user_id and role = 'student'::public.dli_role
  ) then
    raise exception 'Student account not found' using errcode = '22023';
  end if;

  update public.authorised_users
    set full_name = clean_name, updated_at = now()
    where auth_user_id = p_user_id and role = 'student'::public.dli_role;

  insert into public.dli_role_profiles(
    user_id, school_name, school_class, academic_interest, country, state_name, city
  ) values (
    p_user_id, clean_school, clean_class, clean_interest, clean_country, clean_state, clean_city
  ) on conflict (user_id) do update set
    school_name = excluded.school_name,
    school_class = excluded.school_class,
    academic_interest = excluded.academic_interest,
    country = excluded.country,
    state_name = excluded.state_name,
    city = excluded.city,
    updated_at = now();

  insert into public.audit_logs(actor_id, subject_id, event_type, details)
  values (
    auth.uid(), p_user_id, 'student_profile_updated',
    jsonb_build_object('changed_fields', jsonb_build_array(
      'registered_name', 'school', 'school_class', 'academic_interest', 'location'
    ))
  );
  return true;
end;
$q94$;

revoke all on function public.dli_admin_update_student_profile(uuid,text,text,text,text,text,text,text)
  from public, anon, authenticated;
grant execute on function public.dli_admin_update_student_profile(uuid,text,text,text,text,text,text,text)
  to authenticated;
comment on function public.dli_admin_update_student_profile(uuid,text,text,text,text,text,text,text)
  is 'Owner/Admin-only audited updates to a Student registered name and academic profile; assignments and finance records use separate workflows.';
