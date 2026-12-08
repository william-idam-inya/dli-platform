-- Q93: permanent removal for explicitly supported administrative records.
-- This is an opt-in path; it never cascades into linked teaching, payment,
-- communication or audit records. Those references block the deletion.
create or replace function public.dli_admin_permanently_delete_record(
  p_record_type text,
  p_record_id uuid,
  p_reason text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_actor_uid uuid := auth.uid();
  v_actor_role public.dli_role;
  v_table text;
  v_record jsonb;
  v_fk record;
  v_join text;
  v_terms record;
  v_has_reference boolean;
  v_reference_found boolean := false;
  v_reason text := pg_catalog.btrim(coalesce(p_reason, ''));
  v_event_type text;
begin
  if v_actor_uid is null or p_record_id is null then
    raise exception 'A signed-in administrator and record are required'
      using errcode = '42501';
  end if;
  if pg_catalog.length(v_reason) < 12 or pg_catalog.length(v_reason) > 500 then
    raise exception 'An administrative reason of 12 to 500 characters is required'
      using errcode = '22023';
  end if;

  select au.role into v_actor_role
  from public.authorised_users au
  join auth.users u on u.id = au.auth_user_id
  where au.auth_user_id = v_actor_uid
    and au.status = 'active'::public.dli_account_status
    and au.archived_at is null
    and au.role in ('owner'::public.dli_role, 'admin'::public.dli_role)
    and au.email = pg_catalog.lower(u.email)
    and u.email_confirmed_at is not null
  for update of au;
  if not found then
    raise exception 'Only an active Founder or Admin may permanently delete records'
      using errcode = '42501';
  end if;

  v_table := case p_record_type
    when 'programme' then 'programmes'
    when 'academic_level' then 'academic_levels'
    when 'subject' then 'subjects'
    when 'course' then 'courses'
    when 'teaching_class' then 'teaching_classes'
    when 'class_session' then 'class_sessions'
    when 'meeting' then 'dli_external_meetings'
    when 'broadcast_draft' then 'in_app_announcements'
    when 'support_feedback' then 'member_feedback'
    when 'removed_message' then 'dli_direct_messages'
    else null
  end;
  if v_table is null then
    raise exception 'This record type cannot be permanently deleted here'
      using errcode = '22023';
  end if;

  execute pg_catalog.format(
    'select pg_catalog.to_jsonb(t) from public.%I t where t.id = $1 for update',
    v_table
  ) into v_record using p_record_id;
  if v_record is null then
    raise exception 'The record was not found or has already been removed'
      using errcode = '22023';
  end if;

  if p_record_type = 'teaching_class'
     and v_record->>'state' not in ('draft', 'archived') then
    raise exception 'Only a draft or archived class can be permanently deleted'
      using errcode = '23514';
  elsif p_record_type = 'class_session'
     and coalesce((v_record->>'is_published')::boolean, false)
     and not coalesce((v_record->>'is_cancelled')::boolean, false) then
    raise exception 'Unpublish or cancel the session before permanently deleting it'
      using errcode = '23514';
  elsif p_record_type = 'meeting'
     and (v_record->>'status' <> 'cancelled') then
    raise exception 'Cancel the meeting before permanently deleting it'
      using errcode = '23514';
  elsif p_record_type = 'broadcast_draft'
     and (v_record->>'status' <> 'draft') then
    raise exception 'Published broadcasts are retained; only drafts can be deleted'
      using errcode = '23514';
  elsif p_record_type = 'removed_message'
     and (v_record->>'deleted_at' is null or v_record->>'file_id' is not null) then
    raise exception 'Only a removed text message without an attachment can be permanently deleted'
      using errcode = '23514';
  end if;

  -- Find every direct foreign-key reference using the catalog columns. Skip
  -- audit_logs: its auth-user references are set NULL and its JSON details are
  -- deliberately retained as the administrative history of this removal.
  for v_fk in
    select c.oid, c.conrelid, c.conkey, c.confkey, c.conname
    from pg_catalog.pg_constraint c
    where c.contype = 'f'
      and c.confrelid = pg_catalog.to_regclass('public.' || v_table)
      and c.conrelid <> 'public.audit_logs'::regclass
  loop
    if p_record_type = 'programme'
       and v_fk.conrelid = 'public.dli_program_tutor_compensation'::regclass then
      continue;
    end if;
    select pg_catalog.string_agg(
      pg_catalog.format('target.%I = dependent.%I', target_att.attname, dependent_att.attname),
      ' and ' order by target_key.ordinality
    ) into v_join
    from pg_catalog.unnest(v_fk.confkey) with ordinality as target_key(attnum, ordinality)
    join pg_catalog.unnest(v_fk.conkey) with ordinality as dependent_key(attnum, ordinality)
      on dependent_key.ordinality = target_key.ordinality
    join pg_catalog.pg_attribute target_att
      on target_att.attrelid = pg_catalog.to_regclass('public.' || v_table)
      and target_att.attnum = target_key.attnum
    join pg_catalog.pg_attribute dependent_att
      on dependent_att.attrelid = v_fk.conrelid
      and dependent_att.attnum = dependent_key.attnum;

    execute pg_catalog.format(
      'select exists (select 1 from %s as dependent '
      || 'join public.%I as target on %s where target.id = $1)',
      v_fk.conrelid::regclass, v_table, v_join
    ) into v_has_reference using p_record_id;
    if v_has_reference then
      v_reference_found := true;
      exit;
    end if;
  end loop;
  if v_reference_found then
    raise exception 'This record still has linked history. Remove or resolve linked records first.'
      using errcode = '23503';
  end if;

  v_event_type := case
    when p_record_type in ('programme', 'academic_level', 'subject', 'course', 'teaching_class')
      then 'academic.record_permanently_deleted'
    when p_record_type in ('class_session', 'meeting')
      then 'timetable.record_permanently_deleted'
    when p_record_type = 'support_feedback'
      then 'support.record_permanently_deleted'
    else 'communications.record_permanently_deleted'
  end;

  insert into public.audit_logs(actor_id, event_type, details)
  values (
    v_actor_uid,
    v_event_type,
    pg_catalog.jsonb_build_object(
      'record_type', p_record_type,
      'record_id', p_record_id,
      'record_name', coalesce(v_record->>'name', v_record->>'title', v_record->>'full_name'),
      'reason', v_reason
    )
  );

  if p_record_type = 'programme' then
    select tutor_per_class_ngn, tutor_data_allowance_monthly_ngn
      into v_terms
      from public.dli_program_tutor_compensation
      where programme_id = p_record_id;
    if found then
      insert into public.audit_logs(actor_id, event_type, details)
      values (v_actor_uid, 'finance.programme_tutor_terms_removed',
        pg_catalog.jsonb_build_object(
          'programme_id', p_record_id,
          'tutor_per_class_ngn', v_terms.tutor_per_class_ngn,
          'tutor_data_allowance_monthly_ngn', v_terms.tutor_data_allowance_monthly_ngn,
          'reason', v_reason
        ));
      delete from public.dli_program_tutor_compensation
        where programme_id = p_record_id;
    end if;
  end if;

  execute pg_catalog.format('delete from public.%I where id = $1', v_table)
    using p_record_id;
  return pg_catalog.jsonb_build_object('deleted', true, 'record_type', p_record_type);
end
$fn$;

revoke all on function public.dli_admin_permanently_delete_record(text, uuid, text)
  from public, anon, authenticated;
grant execute on function public.dli_admin_permanently_delete_record(text, uuid, text)
  to authenticated;
comment on function public.dli_admin_permanently_delete_record(text, uuid, text)
  is 'Owner/Admin-only permanent removal for whitelisted records; linked records block deletion and audit history remains.';

-- Auth users are removed only through the server-side Auth Admin API. The two
-- identity-profile rows follow the Auth identity; operational/history rows do
-- not cascade. Login events are retained with the user key cleared.
do $fk$
declare
  v_constraint record;
begin
  for v_constraint in
    select c.conname, c.conrelid::regclass as relation_name
    from pg_catalog.pg_constraint c
    join pg_catalog.pg_attribute a
      on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f'
      and c.confrelid = 'auth.users'::regclass
      and pg_catalog.cardinality(c.conkey) = 1
      and (
        (c.conrelid = 'public.authorised_users'::regclass and a.attname = 'auth_user_id')
        or (c.conrelid = 'public.profiles'::regclass and a.attname = 'id')
        or (c.conrelid = 'public.login_activity'::regclass and a.attname = 'user_id')
      )
  loop
    execute pg_catalog.format('alter table %s drop constraint %I',
      v_constraint.relation_name, v_constraint.conname);
  end loop;
end
$fk$;

alter table public.authorised_users
  add constraint q93_authorised_identity_auth_fk
  foreign key (auth_user_id) references auth.users(id) on delete cascade;
alter table public.profiles
  add constraint q93_profile_identity_auth_fk
  foreign key (id) references auth.users(id) on delete cascade;
alter table public.login_activity alter column user_id drop not null;
alter table public.login_activity
  add constraint q93_login_activity_auth_fk
  foreign key (user_id) references auth.users(id) on delete set null;

alter table public.authorised_users
  add column permanent_delete_pending_at timestamptz,
  add column permanent_delete_pending_by uuid references auth.users(id) on delete set null;

create or replace function private.guard_dli_pending_account_deletion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $guard$
begin
  if old.permanent_delete_pending_at is not null
     and pg_catalog.current_setting('dli.allow_pending_account_delete', true) is distinct from 'on' then
    if tg_op = 'DELETE' and pg_catalog.pg_trigger_depth() > 1 then
      return old;
    end if;
    raise exception 'This account is being permanently removed; retry after the operation finishes'
      using errcode = '55000';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end
$guard$;
revoke all on function private.guard_dli_pending_account_deletion()
  from public, anon, authenticated, service_role;
create trigger authorised_users_pending_delete_guard
  before update or delete on public.authorised_users
  for each row execute function private.guard_dli_pending_account_deletion();

create or replace function public.admin_prepare_dli_user_deletion(
  p_actor_uid uuid,
  p_registry_id uuid,
  p_confirm_email text,
  p_reason text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $prepare$
declare
  v_actor public.authorised_users%rowtype;
  v_target public.authorised_users%rowtype;
  v_fk record;
  v_join text;
  v_dependency boolean;
  v_reason text := pg_catalog.btrim(coalesce(p_reason, ''));
begin
  select au.* into v_actor
  from public.authorised_users au
  join auth.users u on u.id = au.auth_user_id
  where au.auth_user_id = p_actor_uid
    and au.status = 'active'::public.dli_account_status
    and au.archived_at is null
    and au.role in ('owner'::public.dli_role, 'admin'::public.dli_role)
    and au.email = pg_catalog.lower(u.email)
    and u.email_confirmed_at is not null
  for update of au;
  if not found then
    raise exception 'Only an active Founder or Admin may permanently delete accounts'
      using errcode = '42501';
  end if;
  if p_registry_id is null or pg_catalog.length(v_reason) < 12
     or pg_catalog.length(v_reason) > 500 then
    raise exception 'A valid account and reason of 12 to 500 characters are required'
      using errcode = '22023';
  end if;

  select au.* into v_target
  from public.authorised_users au
  where au.id = p_registry_id
  for update;
  if not found then
    raise exception 'The account was not found' using errcode = '22023';
  end if;
  if v_target.id = v_actor.id or v_target.auth_user_id = p_actor_uid then
    raise exception 'You cannot delete your own account' using errcode = '42501';
  end if;
  if pg_catalog.lower(pg_catalog.btrim(coalesce(p_confirm_email, ''))) <> v_target.email then
    raise exception 'The confirmation email does not match this account' using errcode = '22023';
  end if;
  if v_target.role is not null and not exists (
    select 1 from public.role_assignment_policies rp
    where rp.grantor_role = v_actor.role and rp.granted_role = v_target.role
  ) then
    raise exception 'This account role is outside your authority' using errcode = '42501';
  end if;

  if v_target.auth_user_id is null then
    if not (
      v_target.status = 'pending'::public.dli_account_status
      or (v_target.status = 'revoked'::public.dli_account_status and v_target.archived_at is not null)
    ) then
      raise exception 'Only a pending invitation or archived revoked entry without a sign-in identity can be deleted directly'
        using errcode = '22023';
    end if;
    insert into public.audit_logs(actor_id, event_type, details)
    values (p_actor_uid,
      case when v_target.status = 'pending'::public.dli_account_status
        then 'user.invitation_permanently_deleted'
        else 'user.account_record_permanently_deleted'
      end,
      pg_catalog.jsonb_build_object(
        'registry_id', v_target.id, 'role', v_target.role,
        'reason', v_reason
      ));
    delete from public.authorised_users where id = v_target.id;
    return pg_catalog.jsonb_build_object('deleted', true, 'identity_deleted', false);
  end if;

  if v_target.status <> 'revoked'::public.dli_account_status
     or v_target.archived_at is null then
    raise exception 'Revoke and archive account access before permanent deletion'
      using errcode = '23514';
  end if;
  if v_target.permanent_delete_pending_at is not null then
    if v_target.permanent_delete_pending_at > pg_catalog.now() - interval '5 minutes' then
      raise exception 'This account is already being permanently removed'
        using errcode = '55000';
    end if;
    perform pg_catalog.set_config('dli.allow_pending_account_delete', 'on', true);
    update public.authorised_users
      set permanent_delete_pending_at = null,
          permanent_delete_pending_by = null
      where id = v_target.id;
    insert into public.audit_logs(actor_id, subject_id, event_type, details)
    values (p_actor_uid, v_target.auth_user_id, 'user.permanent_deletion_failed',
      pg_catalog.jsonb_build_object(
        'registry_id', v_target.id,
        'reason', 'A previous removal request expired before completion.'
      ));
  end if;

  -- Any non-anonymising public dependency blocks account removal. SET NULL
  -- references preserve their event/record while detaching the identity.
  for v_fk in
    select c.oid, c.conrelid, c.conkey, c.confkey, c.conname
    from pg_catalog.pg_constraint c
    join pg_catalog.pg_class dependent_table on dependent_table.oid = c.conrelid
    join pg_catalog.pg_namespace dependent_schema on dependent_schema.oid = dependent_table.relnamespace
    where c.contype = 'f'
      and c.confrelid = 'auth.users'::regclass
      and c.confdeltype <> 'n'
      and dependent_schema.nspname = 'public'
      and c.conrelid not in (
        'public.authorised_users'::regclass,
        'public.profiles'::regclass,
        'public.audit_logs'::regclass
      )
  loop
    select pg_catalog.string_agg(
      pg_catalog.format('target.%I = dependent.%I', target_att.attname, dependent_att.attname),
      ' and ' order by target_key.ordinality
    ) into v_join
    from pg_catalog.unnest(v_fk.confkey) with ordinality as target_key(attnum, ordinality)
    join pg_catalog.unnest(v_fk.conkey) with ordinality as dependent_key(attnum, ordinality)
      on dependent_key.ordinality = target_key.ordinality
    join pg_catalog.pg_attribute target_att
      on target_att.attrelid = 'auth.users'::regclass
      and target_att.attnum = target_key.attnum
    join pg_catalog.pg_attribute dependent_att
      on dependent_att.attrelid = v_fk.conrelid
      and dependent_att.attnum = dependent_key.attnum;

    execute pg_catalog.format(
      'select exists (select 1 from %s as dependent '
      || 'join auth.users as target on %s where target.id = $1)',
      v_fk.conrelid::regclass, v_join
    ) into v_dependency using v_target.auth_user_id;
    if v_dependency then
      raise exception 'This account has linked DLI history that must be retained; use archive instead'
        using errcode = '23503';
    end if;
  end loop;

  update public.authorised_users
    set permanent_delete_pending_at = pg_catalog.now(),
        permanent_delete_pending_by = p_actor_uid
    where id = v_target.id;
  insert into public.audit_logs(actor_id, subject_id, event_type, details)
  values (p_actor_uid, v_target.auth_user_id, 'user.permanent_deletion_started',
    pg_catalog.jsonb_build_object(
      'registry_id', v_target.id, 'role', v_target.role,
      'reason', v_reason
    ));
  return pg_catalog.jsonb_build_object(
    'deleted', false,
    'registry_id', v_target.id,
    'auth_user_id', v_target.auth_user_id,
    'email', v_target.email,
    'role', v_target.role
  );
end
$prepare$;

revoke all on function public.admin_prepare_dli_user_deletion(uuid, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.admin_prepare_dli_user_deletion(uuid, uuid, text, text)
  to service_role;

create or replace function public.admin_finish_dli_user_deletion(
  p_actor_uid uuid,
  p_registry_id uuid,
  p_email text,
  p_role text,
  p_reason text
) returns void
language plpgsql
security definer
set search_path = ''
as $finish$
begin
  if not exists (
    select 1 from public.authorised_users au
    join auth.users u on u.id = au.auth_user_id
    where au.auth_user_id = p_actor_uid
      and au.status = 'active'::public.dli_account_status
      and au.archived_at is null
      and au.role in ('owner'::public.dli_role, 'admin'::public.dli_role)
      and au.email = pg_catalog.lower(u.email)
      and u.email_confirmed_at is not null
  ) then
    raise exception 'Active Founder/Admin authority required' using errcode = '42501';
  end if;
  if exists (select 1 from public.authorised_users where id = p_registry_id)
     or exists (select 1 from auth.users where lower(email) = lower(p_email)) then
    raise exception 'The sign-in identity has not been fully removed' using errcode = '55000';
  end if;
  insert into public.audit_logs(actor_id, event_type, details)
  values (p_actor_uid, 'user.permanently_deleted',
    pg_catalog.jsonb_build_object(
      'registry_id', p_registry_id,
      'email', p_email,
      'role', p_role,
      'reason', pg_catalog.btrim(coalesce(p_reason, ''))
    ));
end
$finish$;

revoke all on function public.admin_finish_dli_user_deletion(uuid, uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.admin_finish_dli_user_deletion(uuid, uuid, text, text, text)
  to service_role;

create or replace function public.admin_abort_dli_user_deletion(
  p_actor_uid uuid,
  p_registry_id uuid,
  p_reason text
) returns void
language plpgsql
security definer
set search_path = ''
as $abort$
begin
  if not exists (
    select 1 from public.authorised_users au
    join auth.users u on u.id = au.auth_user_id
    where au.auth_user_id = p_actor_uid
      and au.status = 'active'::public.dli_account_status
      and au.archived_at is null
      and au.role in ('owner'::public.dli_role, 'admin'::public.dli_role)
      and au.email = pg_catalog.lower(u.email)
      and u.email_confirmed_at is not null
  ) then
    raise exception 'Active Founder/Admin authority required' using errcode = '42501';
  end if;
  perform pg_catalog.set_config('dli.allow_pending_account_delete', 'on', true);
  update public.authorised_users
    set permanent_delete_pending_at = null,
        permanent_delete_pending_by = null
    where id = p_registry_id and permanent_delete_pending_by = p_actor_uid;
  insert into public.audit_logs(actor_id, event_type, details)
  values (p_actor_uid, 'user.permanent_deletion_failed',
    pg_catalog.jsonb_build_object(
      'registry_id', p_registry_id,
      'reason', pg_catalog.left(pg_catalog.btrim(coalesce(p_reason, 'Delete request failed')), 500)
    ));
end
$abort$;

revoke all on function public.admin_abort_dli_user_deletion(uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.admin_abort_dli_user_deletion(uuid, uuid, text)
  to service_role;
