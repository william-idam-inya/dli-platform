#!/usr/bin/env node
// Q35 source checks: authenticated role boundaries, Free Student Drive routing,
// single-source navigation, private Realtime, and externally authored quiz links.
// Read-only; never contacts production or needs auth credentials.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const permissions=read('src/auth/permissions.ts');
const hub=read('src/pages/LearningHubPage.tsx');
const auth=read('src/auth/AuthProvider.tsx');
const pwd=read('src/auth/PasswordInput.tsx');
const styles=read('src/styles.css');
const shell=read('src/components/AppShell.tsx');
const people=read('src/pages/PeopleDirectoryPage.tsx');
const peopleSQL=read('supabase/migrations/20261115214500_stage_q35_role_people_private_realtime.sql');
const freeSQL=read('supabase/migrations/20261115213000_stage_q35_free_student_learning_finance_roles.sql');
const dm=read('src/pages/DirectMessagesPage.tsx');
const composer=read('src/components/DirectMessageComposer.tsx');
const rec=read('src/components/ChatMediaRecorder.tsx');
const live=read('src/lib/useDirectRealtime.ts');
const nav=read('src/data/navigation.ts');
const app=read('src/App.tsx');
const manifest=JSON.parse(read('scripts/migration-integrity-manifest.json'));
const paths=permissions.match(/export const DLI_ROLES = \[[\s\S]*?\] as const;/)?.[0]??'';
for(const r of ['owner','admin','assistant_admin','tutor','student'])
 assert.ok(paths.includes("'"+r+"'"),'Missing active role '+r);
assert.ok(!paths.includes('academic_coordinator')&&!paths.includes('finance_officer'),
 'Retired organisational roles must not be active UI roles');
for(const p of ['/study','/learning','/assessments','/attendance'])
 assert.ok(permissions.includes("'"+p+"'"),'Student learning path not declared '+p);
assert.ok(!hub.includes('freeStudent?')&&!hub.includes('private lessons, assignments, quizzes,'),
 'Learning access must not depend on a retired Free Student branch');
assert.ok(permissions.includes("role==='student'&&!hasStudentAccess"),
 'Student learning routes must be gated by approved access');
assert.ok(hub.includes('dli_class_drive_folders')&&hub.includes('assistant_admin')&&hub.includes("account?.role==='tutor'"),
 'Drive resources are available to Assistant Admins and assigned Tutors under class RLS');
assert.ok(!existsSync(new URL('../src/pages/QuizPage.tsx',import.meta.url))&&
 !existsSync(new URL('../src/pages/QuizPage.css',import.meta.url))&&
 !hub.includes("import('./QuizPage')")&&
 app.includes('<Route path="/quizzes" element={<Navigate to="/study" replace/>}/>'),
 'Internal quiz submission UI must be retired and legacy quiz links must route to Drive resources');
for(const t of ["p.code='dli-scholars-club'",'private.dli_is_paid(auth.uid())',
 'm.student_id=auth.uid()','m.is_active','m.class_is_published',
 "tc.class_type='free_demo'","tc.state='published'",
 'private.can_read_dli_offering','private.can_edit_dli_offering',
 'private.dli_q35_active_role_guard', 'finance_officer',
 'assistant_admin'
])assert.ok(freeSQL.includes(t),'Missing academic/role security rule '+t);
assert.ok(!auth.includes("window.addEventListener('focus'")&&!auth.includes("document.addEventListener('visibilitychange'"),
 'Tab focus must not unmount active workspaces');
assert.ok(auth.includes("current==='active'||current==='applicant'?current:'checking'"),
 'Verified workspace and pending registration must remain mounted during silent session refresh');
assert.ok(pwd.includes('auth-password-toggle')&&pwd.includes('<Eye'),
 'All reusable password fields must have reveal button');
assert.ok(styles.includes('.auth-password-field>.auth-password-toggle')&&styles.includes('right:4px'),
 'Password visibility control must be inside input right edge');
assert.ok(!existsSync(new URL('../src/components/WorkspaceFocus.tsx',import.meta.url))&&
 !existsSync(new URL('../src/components/WorkspaceFocus.css',import.meta.url))&&
 !shell.includes('WorkspaceFocus')&&!shell.includes('dli-workspace-trigger-row')&&
 shell.includes('{children}'),
 'Keep page sections inline and remove the duplicate global panel-navigation layer');
for(const t of ['Students','Assistant Admin','People directory',
 "rpc('dli_people_directory')",'/communications?compose='])
 assert.ok(people.includes(t),'Missing role-grouped People directory '+t);
assert.doesNotMatch(people,/Free Students|Paid Students/,
 'The People directory must use one Students group');
assert.ok(app.includes('<PeopleDirectoryPage studentsOnly')&&nav.includes("path:'/people'"),
 'People directory must be accessible in navigation');
for(const t of ["role='student'::public.dli_role",'dli_people_directory',
 "private.current_role() IN",'dli_realtime_direct_allowed',
 'private.dli_direct_allowed','CREATE POLICY dli_q35_direct_realtime_receive',
 'CREATE POLICY dli_q35_direct_realtime_send','realtime.messages'])
 assert.ok(peopleSQL.includes(t),'Missing privacy-secured people or private Realtime '+t);
for(const t of ["chatRoles.map(group=>", "query.get('compose')",
  'dli-live-chat-header','useDirectRealtime','onActivity={realtime.sendActivity}'])
 assert.ok(dm.includes(t),'Missing role-grouped live chat feature '+t);
assert.ok(!dm.includes('calling.start(')&&!dm.includes('useDliCalls')&&
 !dm.includes('dli-live-call-actions'),'Direct messages must not offer calls');
assert.ok(composer.includes("onRecordingChange=")&&composer.includes("onActivity(e.target.value.trim()?'typing':null)"),
 'Composer must dispatch actual activity');
assert.ok(rec.includes('onRecordingChange?.(next)')&&rec.includes('onRecordingChange?.(null)'),
 'Recorder must signal start/stop, not fake recording status');
for(const t of ['private:true','presence:{key:uid}',"event:'dli_activity'",
  "event:'sync'",'window.setTimeout(()=>setActivity(null),3000)'])
 assert.ok(live.includes(t),'Presence/Broadcast missing security or auto-clear '+t);
assert.ok(!live.includes("event:'dli_call'")&&!shell.includes('<CallProvider>'),
 'No live call event or global call receiver may remain mounted');
for(const f of [
 '20261115213000_stage_q35_free_student_learning_finance_roles.sql',
 '20261115214500_stage_q35_role_people_private_realtime.sql'
])assert.ok(manifest.entries.some(x=>x.file===f&&/^[a-f0-9]{40}$/.test(x.gitBlobSha1)),
 'Missing hash-pinned development migration '+f);
const conferenceHistory=read('supabase/migrations/20261115220000_stage_q35c_conference_governance.sql');
const conferenceRetirement=read('supabase/migrations/20261204152915_stage_q83_external_meeting_manual_distribution.sql');
for(const token of ['CREATE TABLE public.dli_conference_rooms',
 'CREATE TABLE public.dli_conference_attendees','CREATE TABLE public.dli_conference_chat',
 'private.dli_conference_eligible','private.dli_is_paid(auth.uid())',
 "r.room_type='admin_leadership'","r.room_type='tutors_conference'",
 "c.state='published'","m.student_id=auth.uid()",
 'dli_conference_is_host','dli_conference_action_impl','dli_conference_send_impl',
 'dli_conference_rooms_read','dli_conference_chat_read','SECURITY INVOKER'])
 assert.ok(conferenceHistory.includes(token),'Historical conference safeguard missing '+token);
for(const token of ['public.dli_conference_create(text,text,text,uuid)',
 'public.dli_conference_join(uuid)','public.dli_conference_action(uuid,text,uuid)',
 'public.dli_conference_send(uuid,text)','public.dli_schedule_conference(uuid,timestamptz)',
 'public.dli_prod_realtimekit_access(uuid)','public.dli_push_enqueue_due_conferences()',
 "'public.dli_conference_rooms',",
 "'public.dli_dev_realtimekit_room_map',",
 "'public.dli_prod_realtimekit_room_map'",
 'drop trigger if exists dli_q52_urgent_push'])
 assert.ok(conferenceRetirement.includes(token),'Retired conferencing backend access missing '+token);
assert.ok(manifest.entries.some(x=>x.file==='20261115220000_stage_q35c_conference_governance.sql'
 &&/^[a-f0-9]{40}$/.test(x.gitBlobSha1)),'Historical conference migration hash pin missing');
assert.ok(!nav.includes("path: '/conferences'")&&!app.includes('ConferenceRoomsPage')
 &&app.includes('path="/conference-rooms" element={<Navigate to="/timetable?tab=meet"'),
 'Old conferencing routes must forward into the external Google Meet schedule');
const roleGrantFix=read('supabase/migrations/20261115223000_stage_q35d_retire_role_grants.sql');
assert.ok(roleGrantFix.includes('DELETE FROM public.role_assignment_policies')
 &&roleGrantFix.includes('finance_officer')&&roleGrantFix.includes('academic_coordinator'),
 'Retired roles must not appear in role assignment matrix');
assert.ok(manifest.entries.some(x=>x.file==='20261115223000_stage_q35d_retire_role_grants.sql'),
 'Retired-role migration missing integrity ledger');
const userEdge=read('supabase/functions/admin-manage-users/index.ts');
assert.ok(!userEdge.includes("  'owner', 'admin', 'assistant_admin', 'academic_coordinator'"),
 'Edge Function must not accept retired role assignments');
console.log('Q35 checks passed: role and learning safeguards remain; page sections stay inline, quiz routes use Drive, and retired conferences use Google Meet.');
