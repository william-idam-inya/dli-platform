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
const bell=read('src/components/WorkspaceNotificationBell.tsx');
const reminder=read('src/components/ClassReminderBanner.tsx');
const app=read('src/App.tsx');
const main=read('src/main.tsx');
const authPages=read('src/auth/AuthPages.tsx');
const searchStyles=read('src/components/SearchBarWithMediaScope.css');
const q83=read('supabase/migrations/20261204152915_stage_q83_external_meeting_manual_distribution.sql');
const q84=read('supabase/migrations/20261204152929_q84_editorial_drive_resources_and_urgent_broadcasts.sql');
const q85=read('supabase/migrations/20261204153300_q85_drive_visibility_paid_class_guard.sql');
const studentAccess=read('supabase/migrations/20261208071534_student_only_paid_access.sql');
const manifest=JSON.parse(read('scripts/migration-integrity-manifest.json'));

assert.equal((shell.match(/<header className="redesign-topbar">/g)||[]).length,1,'App has one compact title/profile/notification header');
assert.ok(shell.includes('<WorkspaceNotificationBell ')&&
 shell.includes('<header className="redesign-topbar">')&&shell.includes('<ClassReminderBanner/>'),
 'Notifications stay inside the compact header and class reminders stay mounted');
assert.ok(shell.includes('redesign-page-title')&&shell.includes('<ProfileAvatar')&&shell.includes('WorkspaceNotificationBell'),'Header contains title, profile and bell');
assert.ok(shell.includes('<GlobalSearch/>')&&
 !shell.slice(shell.indexOf('<header className="redesign-topbar">'),shell.indexOf('<ClassReminderBanner/>')).includes('GlobalSearch')&&
 !shell.includes('DliMessageBadge'),'Global search lives in the sidebar, not the compact header');
assert.ok(styles.includes('.dli-redesign.dli-sidebar-collapsed .desktop-sidebar { transform:none; visibility:visible; pointer-events:auto; }')&&
 styles.includes('.dli-redesign.dli-sidebar-collapsed .main-area { margin-left:var(--rd-sidebar-width); }'),
 'The collapsed desktop sidebar remains a visible icon rail and the canvas reserves its width');
assert.ok(!main.includes('q45-shell.css')&&!main.includes('TopbarUtilityDropdown.css')&&
 !main.includes('compact-sidebar-welcome.css')&&!main.includes('sidebar-navigation-fix.css')&&
 !existsSync(new URL('../src/sidebar-navigation-fix.css',import.meta.url)),
 'Retired duplicate topbar, quick-action and legacy sidebar styles are not globally loaded');
assert.ok(authPages.includes("import './AuthPages.css'")&&existsSync(new URL('../src/auth/AuthPages.css',import.meta.url)),
 'Authentication loading presentation is scoped to the auth component');
assert.ok(searchStyles.includes('.dli-media-search .dli-global-search-results')&&searchStyles.includes('position:absolute'),
 'Search results retain their popover presentation in the search component stylesheet');
assert.equal(existsSync(new URL('../src/components/DliMessageBadge.tsx',import.meta.url)),false,
 'The retired standalone message badge component is removed');
for(const role of ['student','tutor','admin','assistant-admin','founder'])
 assert.ok(styles.includes(`data-dli-theme="${role}"`),'Missing full-canvas role palette '+role);
assert.ok(styles.includes('@media(max-width:767px)')&&styles.includes('.dli-broadcast-workspace')&&styles.includes('.dli-resource-grid'),'Editorial layouts include mobile breakpoints');
assert.ok(styles.includes("url('/assets/dli-background.png')")&&
 styles.includes('background-blend-mode:normal,screen')&&
 styles.includes('.main-area .page-content :is(')&&
 styles.includes('.dli-people-group')&&styles.includes('.dli-direct-sidebar')&&
 styles.includes('.operational-report-card')&&
 styles.includes('background-size:100% 100%,cover')&&
 styles.includes('background-repeat:no-repeat,no-repeat'),
 'The DLI image is blended across shared navigation, headers and workspace surfaces with non-tiling crops');
assert.ok(styles.includes('.dli-redesign .main-area,.dli-redesign .page-content { background:var(--rd-canvas); }'),
 'The deep role canvas remains unchanged by the decorative image layer');
assert.ok(existsSync(new URL('../public/assets/dli-background.png',import.meta.url)),
 'The supplied DLI background asset is available to the app');
assert.ok(permissions.includes("'/study': ['owner', 'admin', 'assistant_admin', 'tutor', 'student']"),'Assistant Admin can reach Drive resources');
assert.ok(resources.includes('drive\\.google\\.com\\/drive\\/')&&resources.includes('dli_class_drive_folders')&&resources.includes('rel="noopener noreferrer"'),'Subject resource cards validate and route to external Drive folders');
assert.ok(!resources.includes('learning_assignments')&&!resources.includes('learning_submissions'),'Built-in submission and gradebook modules are absent from the active learning page');
for(const file of ['src/pages/AssessmentPage.tsx','src/pages/LearningPage.tsx','src/pages/LessonFilesPanel.tsx','src/components/CourseOutlinePanel.tsx'])
 assert.equal(existsSync(new URL('../'+file,import.meta.url)),false,'Deprecated LMS component remains: '+file);
assert.ok(broadcasts.includes("from('in_app_announcements')")&&broadcasts.includes("update({status:'published'})")&&broadcasts.includes('The DLI Founder must publish it'),'Broadcasts use audited role-targeted records and a separate Founder publish step');
assert.match(bell,/from\('in_app_announcements'\)[\s\S]*?\.eq\('status', 'published'\)[\s\S]*?\.eq\('audience_role', role\)/,
 'Notification previews only use published broadcasts within the permitted audience');
assert.match(bell,/aria-expanded={open}[\s\S]*?redesign-notification-panel/);
assert.doesNotMatch(bell,/Platform updates|No urgent updates at this time\.|All updates/);
assert.ok(reminder.includes("from('dli_external_meetings')")&&reminder.includes('30*60*1000')&&reminder.includes('meet_url'),'Meet reminder is attendee-scoped and links directly to the external session');
assert.ok(app.includes('tab=broadcasts')&&app.includes('<BroadcastChannelsPage/>'),'Broadcast channel route is active');
assert.ok(q84.includes('enable row level security')&&q84.includes('can_read_class_drive_folder')&&q84.includes('is_urgent boolean')&&q84.includes('grant update(folder_url)'),'Q84 schema enables RLS and least-privilege link/urgency fields');
assert.ok(studentAccess.includes("c.class_type<>'free_demo'")&&studentAccess.includes('private.dli_is_paid')&&
 studentAccess.includes('private.current_account_role()'),'Approved Student access excludes retired demos and preserves applicant onboarding');
assert.ok(q83.includes('dli_dev_realtimekit_room_map')&&q83.includes('dli_prod_realtimekit_room_map'),'Q83 handles both development and production conference table names');
for(const file of ['20261204152915_stage_q83_external_meeting_manual_distribution.sql','20261204152929_q84_editorial_drive_resources_and_urgent_broadcasts.sql','20261204153300_q85_drive_visibility_paid_class_guard.sql'])
 assert.ok(manifest.entries.some(entry=>entry.file===file),'Migration integrity manifest must include '+file);
console.log('Q84/Q85 editorial shell, role themes, Drive RLS, broadcasts, reminders and deprecated LMS retirement verified.');
