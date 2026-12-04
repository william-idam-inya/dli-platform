#!/usr/bin/env node
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const base=read('supabase/migrations/20261126132029_stage_q78_external_meetings_reminders.sql');
const revision=read('supabase/migrations/20261204152915_stage_q83_external_meeting_manual_distribution.sql');
const ui=read('src/pages/MeetingsPage.tsx');
const app=read('src/App.tsx');
const push=read('supabase/functions/send-call-push/index.ts');
const recovery=read('supabase/migrations/20261126132034_stage_q79_email_outbox_recovery.sql');
const scheduler=read('supabase/migrations/20261126132830_stage_q80_scheduled_notification_dispatch.sql');
const apiKeySchedule=read('supabase/migrations/20261126132838_stage_q81_dispatch_api_key.sql');
const manifest=JSON.parse(read('scripts/migration-integrity-manifest.json'));
for(const needle of [
 'dli_external_meetings','dli_external_meeting_attendees','private.can_read_external_meeting',
 'private.can_manage_external_meeting','dli_create_external_meeting','ends_at',
 'private.retire_cancelled_external_meeting'
])assert.ok(base.includes(needle),'Missing external meeting safeguard: '+needle);
for(const needle of ['create or replace function public.dli_create_external_meeting',
 "default '{}'::integer[]",'security invoker','select distinct unnest(p_attendee_ids)',
 'insert into public.dli_external_meeting_attendees','revoke all on table public.dli_notices',
 'public.dli_notice_recipients,','public.communication_reminders',
 'dli_meeting_reminders_create','communication_reminders_insert',
 'drop trigger if exists dli_notice_email_enqueue',
 'drop trigger if exists dli_meeting_reminder_email_enqueue',
 'drop trigger if exists dli_meeting_reminder_push_enqueue',
 'drop trigger if exists dli_q52_urgent_push',
 'public.dli_conference_create(text,text,text,uuid)',
 'public.dli_conference_join(uuid)','public.dli_conference_action(uuid,text,uuid)',
 'public.dli_conference_send(uuid,text)','public.dli_schedule_conference(uuid,timestamptz)',
 'public.dli_prod_realtimekit_access(uuid)','public.dli_push_enqueue_due_conferences()',
 'from public,anon,authenticated,service_role','set status=\'withdrawn\' where status=\'live\'',
 "where status in ('pending','sending')",
 "where kind in ('urgent_notice','conference_reminder','meeting_reminder')",
 "set status='cancelled', claimed_at=null"])
 assert.ok(revision.includes(needle),'Missing Q83 backend behavior: '+needle);
for(const needle of ['meet.google.com','type="datetime-local"','p_attendee_ids',
 'Share the meeting details with invitees through WhatsApp','Join Google Meet'])
 assert.ok(ui.includes(needle),'Missing external meeting UI behavior: '+needle);
assert.ok(!ui.includes('p_reminder_offsets')&&!ui.includes('Remind invitees')&&
 !ui.includes('email/reminder queue')&&!ui.includes('announcement is visible'),
 'Meeting UI must leave all announcement and reminder distribution outside DLI');
assert.ok(app.includes('path="/conferences" element={<Navigate to="/timetable?tab=meet"'),
 'Conference route must forward to external meeting links');
assert.ok(app.includes('path="/conference-rooms" element={<Navigate to="/timetable?tab=meet"'),
 'Legacy conference room URLs must forward to the external meeting schedule');
assert.ok(push.includes("body?.kind==='call'")&&push.includes('DLI calling is disabled'),
 'Retired calling push guard remains intact');
assert.ok(!push.includes('RESEND_API_KEY')&&!push.includes('api.resend.com')&&
 !push.includes('dispatchNoticeEmails')&&!push.includes('dli_push_enqueue_due_conferences')&&
 push.includes(".eq('kind','message')")&&push.includes("row.kind!=='message'"),
 'Scheduled delivery must send direct-message push only; announcements, meeting reminders and email stay external');
assert.ok(recovery.includes('claimed_at')&&scheduler.includes('dli_notice_dispatch_token')&&
 scheduler.includes('dli-q80-notification-dispatch')&&apiKeySchedule.includes('dli_publishable_key'),
 'Existing service-only delivery protections remain intact');
assert.ok(manifest.entries.some(x=>x.file==='20261126132029_stage_q78_external_meetings_reminders.sql'));
assert.ok(manifest.entries.some(x=>x.file==='20261204152915_stage_q83_external_meeting_manual_distribution.sql'));
const reminder=read('src/components/ClassReminderBanner.tsx');
assert.ok(reminder.includes('dli_external_meetings')&&reminder.includes('30*60*1000')&&reminder.includes('meet_url'),
 'The in-app class reminder shows only attendee-authorized external Meet links near start time');
console.log('Google Meet access remains role-scoped; reminders are local UI only and outbound distribution remains external.');
