-- Q83: keep Google Meet scheduling and attendee access in DLI, but send
-- invitations and reminders outside the app (owner-managed WhatsApp).
-- The final legacy reminder argument remains optional and is ignored so old
-- clients cannot recreate in-app announcements or email/reminder jobs.

create or replace function public.dli_create_external_meeting(
  p_title text,
  p_description text,
  p_meet_url text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_attendee_ids uuid[],
  p_reminder_offsets integer[] default '{}'::integer[]
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_id uuid;
begin
  if private.current_role() not in (
    'owner'::public.dli_role,
    'admin'::public.dli_role,
    'assistant_admin'::public.dli_role
  ) then
    raise exception 'Only authorised staff may schedule meetings' using errcode='42501';
  end if;

  if coalesce(array_length(p_attendee_ids,1),0)=0 then
    raise exception 'Select at least one active attendee' using errcode='23514';
  end if;
  if p_starts_at is null or p_starts_at<=now() then
    raise exception 'Meeting start time must be in the future' using errcode='23514';
  end if;
  if p_ends_at is null or p_ends_at<=p_starts_at then
    raise exception 'Meeting end time must be after its start time' using errcode='23514';
  end if;

  insert into public.dli_external_meetings(
    title,description,meet_url,starts_at,ends_at,created_by
  ) values (
    btrim(p_title),btrim(coalesce(p_description,'')),p_meet_url,
    p_starts_at,p_ends_at,auth.uid()
  ) returning id into v_id;

  insert into public.dli_external_meeting_attendees(meeting_id,user_id)
  select v_id,selected.user_id
  from (select distinct unnest(p_attendee_ids) as user_id) selected;

  return v_id;
end
$function$;

comment on function public.dli_create_external_meeting(text,text,text,timestamptz,timestamptz,uuid[],integer[])
  is 'Schedules an external Google Meet and grants invited members link visibility. Legacy reminder offsets are ignored; invitations and reminders are distributed externally.';

revoke all on function public.dli_create_external_meeting(text,text,text,timestamptz,timestamptz,uuid[],integer[])
  from public,anon,authenticated;
grant execute on function public.dli_create_external_meeting(text,text,text,timestamptz,timestamptz,uuid[],integer[])
  to authenticated;

-- Keep historical records and service-side delivery internals intact while
-- closing the old browser-facing announcement and reminder write/read paths.
revoke all on table public.dli_notices, public.dli_notice_recipients,
  public.dli_notice_receipts, public.dli_meeting_reminders,
  public.dli_meeting_reminder_deliveries, public.communication_reminders
  from public,anon,authenticated;

drop policy if exists dli_notices_insert on public.dli_notices;
drop policy if exists dli_notices_update on public.dli_notices;
drop policy if exists dli_notice_recipients_insert on public.dli_notice_recipients;
drop policy if exists dli_meeting_reminders_create on public.dli_meeting_reminders;
drop policy if exists dli_meeting_reminder_delivery_create on public.dli_meeting_reminder_deliveries;
drop policy if exists communication_reminders_read on public.communication_reminders;
drop policy if exists communication_reminders_insert on public.communication_reminders;
drop policy if exists communication_reminders_update on public.communication_reminders;

-- Stop server-side delivery too. Keep the rows for audit, but cancel work that
-- would send old in-app/email announcements or reminders after this release.
drop trigger if exists dli_notice_email_enqueue on public.dli_notices;
drop trigger if exists dli_meeting_reminder_email_enqueue on public.dli_meeting_reminders;
drop trigger if exists dli_meeting_reminder_push_enqueue on public.dli_meeting_reminders;

update public.dli_notice_email_outbox
set status='cancelled', claimed_at=null,
    last_error='Automatic announcement and reminder delivery is retired; use owner-managed WhatsApp.'
where status in ('pending','sending');

update public.dli_meeting_reminder_deliveries
set status='cancelled',
    last_error='Automatic meeting reminders are retired; use owner-managed WhatsApp.'
where status='pending';

update public.dli_push_outbox
set status='failed', claimed_at=null,
    last_error='Automatic announcement and meeting reminders are retired; use owner-managed WhatsApp.'
where kind in ('urgent_notice','conference_reminder','meeting_reminder')
  and status in ('pending','sending');

-- Remove the retired in-app conference system from every client-facing path.
-- Keep rows and private audit history for recordkeeping; do not delete data.
-- Development and production use separate RealtimeKit mapping table names.
-- Revoke whichever environment-specific tables exist without making the
-- environment-specific migration path fail on the other project.
do $retire_conference_tables$
declare relation_name text;
declare relation_oid regclass;
begin
  foreach relation_name in array array[
    'public.dli_conference_rooms',
    'public.dli_conference_attendees',
    'public.dli_conference_chat',
    'public.dli_conference_schedules',
    'public.dli_dev_realtimekit_room_map',
    'public.dli_dev_realtimekit_participants',
    'public.dli_prod_realtimekit_room_map',
    'public.dli_prod_realtimekit_participants'
  ] loop
    relation_oid:=to_regclass(relation_name);
    if relation_oid is not null then
      execute format(
        'revoke all on table %s from public,anon,authenticated',
        relation_oid
      );
    end if;
  end loop;
end
$retire_conference_tables$;

drop policy if exists dli_q52_conference_schedule_read on public.dli_conference_schedules;
drop trigger if exists dli_q52_urgent_push on public.dli_notices;

do $retire_in_app_conferencing$
declare routine_signature regprocedure;
declare routine_name text;
begin
  foreach routine_name in array array[
    'public.dli_conference_create(text,text,text,uuid)',
    'public.dli_conference_join(uuid)',
    'public.dli_conference_action(uuid,text,uuid)',
    'public.dli_conference_send(uuid,text)',
    'public.dli_schedule_conference(uuid,timestamptz)',
    'public.dli_prod_realtimekit_access(uuid)',
    'public.dli_push_enqueue_due_conferences()'
  ] loop
    routine_signature:=to_regprocedure(routine_name);
    if routine_signature is not null then
      execute format(
        'revoke all on function %s from public,anon,authenticated,service_role',
        routine_signature
      );
    end if;
  end loop;
end
$retire_in_app_conferencing$;

-- Existing in-app notices are no longer active; WhatsApp is the distribution
-- channel. This preserves their history and leaves meeting records intact.
update public.dli_notices set status='withdrawn' where status='live';
