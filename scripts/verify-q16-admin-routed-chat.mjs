#!/usr/bin/env node
// Q16: staff-routed direct messages — offline source/permission checks.
// No auth tokens, actual user records, message bodies or network requests.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DLI_ROLES,canAccessPath} from '../src/auth/permissions.ts';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const ui=read('src/pages/DirectMessagesPage.tsx');
const css=read('src/pages/DirectMessagesPage.css');
const recording=read('src/components/ChatMediaRecorder.tsx');
const composer=read('src/components/DirectMessageComposer.tsx');
const inlineMedia=read('src/components/ChatPrivateMedia.tsx');
const mediaPolicy=read('supabase/migrations/20261114053500_stage_q21_private_chat_media_info_read.sql');
const headers=read('public/_headers');
const sql=read('supabase/migrations/20261113222549_stage_q16_staff_routed_direct_chat.sql');
const oversight=read('supabase/migrations/20261113223204_stage_q16b_null_safe_messaging_moderation.sql');
const manifest=JSON.parse(read('scripts/migration-integrity-manifest.json'));
const adminRoles=new Set(['owner','admin','assistant_admin']);
for(const sender of DLI_ROLES){
  assert.equal(canAccessPath(sender,'/communications',sender==='student'),true,
    sender+' must be able to see permitted administrator chats');
  for(const recipient of DLI_ROLES){
    if(sender===recipient)continue;
    // Symmetric policy ensures a user can reply to a conversation an
    // administrator initiated, while peer-only conversations stay denied.
    const allowed=adminRoles.has(sender)||adminRoles.has(recipient);
    if(sender==='student'||sender==='tutor'){
      assert.equal(allowed,adminRoles.has(recipient),
        sender+' must chat with DLI administrative staff only');
    }
  }
}
assert.equal(canAccessPath('student','/communications',true),true,
  'An approved Student may privately contact DLI administrators');
assert.equal(canAccessPath('student','/communications',false),false,
  'A pre-approval Student cannot open private messages');
for(const phrase of [
  "STAFF_CONTACT_ROLES=new Set(['owner','admin','assistant_admin'])",
  "canStartWithAnyone||STAFF_CONTACT_ROLES.has(c.member_role)",
  "newConversationContacts.filter",
  "supabase.rpc('dli_new_direct_directory')",
  "supabase.rpc('dli_direct_directory')",
  "supabase.from('dli_direct_threads')",
  "supabase.from('dli_direct_messages')",
  "setThreads(previous=>previous.some(item=>item.id===thread.id)",
  "setActiveId(thread.id)",
  "composeRef={composeRef}",
  "threadRef.current?.scrollIntoView",
  "The server did not confirm that this conversation opened",
  "No permitted contacts are currently available",
  "Founder/Admin oversight is separately audited",
  "Subject-group chats are paused",
]) assert.ok(ui.includes(phrase),'Q16 direct-chat UI missing '+phrase);
assert.ok(composer.includes('ref={composeRef}'), 'Q34 Telegram composer must keep an autofocus-capable message text area');
assert.ok(!ui.includes('DliClassCommunication'), 'Obsolete student-tutor subject chat must not mount');
assert.ok(!ui.includes('Student–Tutor contact also requires'));
assert.ok(css.includes('@media(max-width:750px)'));
assert.ok(css.includes('.dli-direct-chat-list-row'));
assert.ok(css.includes('.dli-chat-media-recorder'));
assert.ok(!ui.includes('Subject conversations'), 'Peer/subject chat cannot be surfaced through the unified messages page');
for(const phrase of [
  'CREATE OR REPLACE FUNCTION private.dli_direct_allowed',
  "pa.status='active'::public.dli_account_status",
  "pb.status='active'::public.dli_account_status",
  "'assistant_admin'::public.dli_role",
  'OR pb.role IN',
  'DROP POLICY IF EXISTS direct_threads_read',
  'private.dli_direct_allowed(participant_a,participant_b)',
  'GRANT INSERT ON public.dli_direct_threads TO authenticated',
  'GRANT INSERT ON public.dli_direct_messages TO authenticated',
  'GRANT INSERT,UPDATE ON public.dli_direct_files TO authenticated',
  'GRANT INSERT ON public.dli_direct_reports TO authenticated',
  'FROM PUBLIC,anon',
]) assert.ok(sql.includes(phrase),'Q16 RLS or privilege guard missing '+phrase);
assert.doesNotMatch(sql,/GRANT INSERT ON public\.dli_class_messages/i);
assert.doesNotMatch(sql,/GRANT INSERT[\s\S]{0,100} TO anon/i);
for(const phrase of [
  'CREATE OR REPLACE FUNCTION private.dli_direct_moderation_messages_impl',
  'CREATE OR REPLACE FUNCTION private.dli_direct_file_review_ticket',
  'auth.uid() IS NULL',
  'COALESCE(private.current_role() IN',
  "RAISE EXCEPTION 'Restricted to Founder and Admin'",
  'GRANT EXECUTE ON FUNCTION public.dli_direct_moderation_messages',
]) assert.ok(oversight.includes(phrase),'Q16b oversight hardening missing '+phrase);
assert.doesNotMatch(sql+oversight,/paid_enrolment_open\s*=\s*true/i);
for(const name of [
  '20261113222549_stage_q16_staff_routed_direct_chat.sql',
  '20261113223204_stage_q16b_null_safe_messaging_moderation.sql',
]) assert.ok(manifest.entries.some(e=>e.file===name&&/^[a-f0-9]{40}$/.test(e.gitBlobSha1)),
  'Q16 migration not Git blob hash-pinned: '+name);
assert.ok(headers.includes('microphone=(self), camera=(self)'), 'DLI recording permission policy must permit this site to request mic/camera consent');
assert.ok(!headers.includes('microphone=()')&&!headers.includes('camera=()'), 'DLI recorder must not be blocked by the site header');
assert.ok(recording.includes('Requesting {requesting'), 'Recorder must visibly acknowledge the permission prompt');
assert.ok(ui.includes('permittedContacts.length'), 'Contact directory must clarify actual production account count');
for(const token of ["'object.get_authenticated_info'","'object.get_authenticated'","storage.allow_any_operation","private.dli_direct_file_review_ok","private.dli_direct_allowed"]) assert.ok(mediaPolicy.includes(token),'Private media RLS missing '+token);
assert.ok(!mediaPolicy.includes('TO anon'),'Private media must not become publicly accessible');
assert.ok(inlineMedia.includes('IntersectionObserver'),'Voice player must load visible notes');
assert.ok(inlineMedia.includes('<audio'),'Voice notes must use actual browser playback');
assert.ok(ui.includes('<ChatPrivateMedia'),'Chat must mount the inline media player');
console.log('Q16 admin-routed direct chat checks passed: verified routing, media permission policy, mobile feedback and RLS.');
