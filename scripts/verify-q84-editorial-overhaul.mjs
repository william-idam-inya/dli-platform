#!/usr/bin/env node
// Q84/Q85 source contract for the shared shell, Drive routing and role channels.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const shell=read('src/components/AppShell.tsx');
const styles=read('src/editorial-platform.css');
const permissions=read('src/auth/permissions.ts');
const resources=read('src/pages/LearningHubPage.tsx');
const broadcasts=read('src/pages/BroadcastChannelsPage.tsx');
const ticker=read('src/components/AnnouncementTicker.tsx');
const reminder=read('src/components/ClassReminderBanner.tsx');
const app=read('src/App.tsx');
const q83=read('supabase/migrations/20261204152915_stage_q83_external_meeting_manual_distribution.sql');
const q84=read('supabase/migrations/20261204152929_q84_editorial_drive_resources_and_urgent_broadcasts.sql');
const q85=read('supabase/migrations/20261204153300_q85_drive_visibility_paid_class_guard.sql');
const manifest=JSON.parse(read('scripts/migration-integrity-manifest.json'));

assert.equal((shell.match(/<header className="redesign-topbar">/g)||[]).length,1,'App has one compact title/profile/notification header');
assert.ok(shell.includes('<AnnouncementTicker/>')&&shell.includes('<ClassReminderBanner/>'),'Shared announcements and class reminder banners are mounted');
assert.ok(shell.includes('redesign-page-title')&&shell.includes('redesign-profile-label')&&shell.includes('WorkspaceNotificationBell'),'Header contains title, profile and bell');
assert.ok(shell.includes('<GlobalSearch/>')&&
 !shell.slice(shell.indexOf('<header className="redesign-topbar">'),shell.indexOf('<AnnouncementTicker/>')).includes('GlobalSearch')&&
 !shell.includes('DliMessageBadge'),'Global search lives in the sidebar, not the compact header');
for(const role of ['free-student','paid-student','tutor','admin','assistant-admin','founder'])
 assert.ok(styles.includes(`data-dli-theme="${role}"`),'Missing full-canvas role palette '+role);
assert.ok(styles.includes('@media(max-width:767px)')&&styles.includes('.dli-broadcast-workspace')&&styles.includes('.dli-resource-grid'),'Editorial layouts include mobile breakpoints');
assert.ok(permissions.includes("'/study': ['owner', 'admin', 'assistant_admin', 'tutor', 'student']"),'Assistant Admin can reach Drive resources');
assert.ok(resources.includes('drive\\.google\\.com\\/drive\\/')&&resources.includes('dli_class_drive_folders')&&resources.includes('rel="noopener noreferrer"'),'Subject resource cards validate and route to external Drive folders');
assert.ok(!resources.includes('learning_assignments')&&!resources.includes('learning_submissions'),'Built-in submission and gradebook modules are absent from the active learning page');
for(const file of ['src/pages/AssessmentPage.tsx','src/pages/LearningPage.tsx','src/pages/LessonFilesPanel.tsx','src/components/CourseOutlinePanel.tsx'])
 assert.equal(existsSync(new URL('../'+file,import.meta.url)),false,'Deprecated LMS component remains: '+file);
assert.ok(broadcasts.includes("from('in_app_announcements')")&&broadcasts.includes("update({status:'published'})")&&broadcasts.includes('The DLI Founder must publish it'),'Broadcasts use audited role-targeted records and a separate Founder publish step');
assert.ok(ticker.includes("eq('is_urgent',true)")&&ticker.includes('audience_role'),'Urgent ticker reads published role-scoped announcements');
assert.ok(reminder.includes("from('dli_external_meetings')")&&reminder.includes('30*60*1000')&&reminder.includes('meet_url'),'Meet reminder is attendee-scoped and links directly to the external session');
assert.ok(app.includes('tab=broadcasts')&&app.includes('<BroadcastChannelsPage/>'),'Broadcast channel route is active');
assert.ok(q84.includes('enable row level security')&&q84.includes('can_read_class_drive_folder')&&q84.includes('is_urgent boolean')&&q84.includes('grant update(folder_url)'),'Q84 schema enables RLS and least-privilege link/urgency fields');
assert.ok(q85.includes("c.class_type='free_demo'")&&q85.includes('private.dli_is_paid'),'Drive reads match free-demo and paid-student class visibility');
assert.ok(q83.includes('dli_dev_realtimekit_room_map')&&q83.includes('dli_prod_realtimekit_room_map'),'Q83 handles both development and production conference table names');
for(const file of ['20261204152915_stage_q83_external_meeting_manual_distribution.sql','20261204152929_q84_editorial_drive_resources_and_urgent_broadcasts.sql','20261204153300_q85_drive_visibility_paid_class_guard.sql'])
 assert.ok(manifest.entries.some(entry=>entry.file===file),'Migration integrity manifest must include '+file);
console.log('Q84/Q85 editorial shell, role themes, Drive RLS, broadcasts, reminders and deprecated LMS retirement verified.');
