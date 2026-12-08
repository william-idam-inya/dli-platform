#!/usr/bin/env node
// Q72: source-only final UX, authentication, role, private media and modal checks.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const auth=read('src/auth/AuthProvider.tsx');
const app=read('src/App.tsx');
const shell=read('src/components/AppShell.tsx');
const nav=read('src/data/navigation.ts');
const home=read('src/pages/DashboardPage.tsx');
const workspace=read('src/components/WorkspacePage.tsx');
const css=read('src/editorial-platform.css');
const baseCss=read('src/redesign.css');
const design=read('src/design-system.css');
const classes=read('src/pages/ClassesWorkspacePage.tsx');
const academics=read('src/pages/CohortCurriculumPage.tsx');
const resources=read('src/pages/LearningHubPage.tsx');
const direct=read('src/pages/DirectMessagesPage.tsx');
const media=read('src/components/ChatPrivateMedia.tsx');
const modal=read('src/components/ModalDialog.tsx');
const policies=read('src/auth/permissions.ts');
const alerts=read('src/components/WorkspaceNotificationBell.tsx');
for(const token of ['authUserId: string | null','hasCompletedProfile: boolean | null',
 "preferredTheme: 'system' | 'light' | 'dark",'updatePreferredTheme:',
 'supabase.auth.getUser()',"from('authorised_users')","from('dli_member_profiles')",
 "from('dli_student_entitlements')"])
 assert.ok(auth.includes(token),'Verified identity/profile guard missing '+token);
assert.ok(app.includes('canAccessPath(account.role,path,account.hasStudentAccess)')&&
 app.includes('<Route path="/academics"')&&app.includes('<Route path="/timetable"'),
 'Routes must remain protected and include approved workspaces');
assert.equal((nav.match(/path:'\//g)||[]).length,7,'Use seven primary workspaces');
for(const token of ['Sidebar','redesign-page-title','AnnouncementTicker','ClassReminderBanner',
 'WorkspaceNotificationBell','ProfileAvatar','disableDliDevicePush','updatePreferredTheme','{children}'])
 assert.ok(shell.includes(token),'Unified shell feature/auth handling missing '+token);
assert.ok(!shell.includes('WorkspaceFocus')&&!shell.includes('dli-workspace-trigger-row'),
 'Page content stays inline without duplicate global section navigation');
assert.ok(shell.includes('<GlobalSearch/>')&&
 !shell.slice(shell.indexOf('<header className="redesign-topbar">'),shell.indexOf('<AnnouncementTicker/>')).includes('GlobalSearch')&&
 !shell.includes('DliMessageBadge'),
 'Keep global search in the sidebar and the compact header free of duplicate shortcuts');
assert.ok(!shell.includes('DliNoticeCenter')&&!shell.includes('GuidedTour')&&
 !shell.includes('FloatingMessenger')&&!shell.includes('QuickMenu'),
 'Retired in-app announcements, Replay tour and overlays must not return');
assert.ok(workspace.includes('canAccessPath(account.role,view.sourcePath,account.hasStudentAccess)'),
 'Workspace tabs retain their specific role restrictions');
assert.ok(home.includes('dli-dashboard-grid')&&home.includes('Study resources')&&
 home.includes('communications?tab=broadcasts')&&!home.includes('metrics.map(item=>'),
 'Dashboard provides concise real destinations without redundant count widgets');
assert.ok(!academics.includes('CourseOutlinePanel')&&academics.includes('course_offerings')&&
 academics.includes('teaching sequence')&&resources.includes("from('dli_class_drive_folders')"),
 'Classes retain subject sequencing and learning materials route to secured Drive folders');
assert.ok(classes.includes('topicsById')&&classes.includes('pacingByClass')&&
 classes.includes('coTutorByClass')&&classes.includes('<ConfirmDialog')&&
 !classes.includes('window.confirm('),'Preserve accessible class timetable and edits');
for(const token of ['dli_new_direct_directory','useDirectRealtime','dli-telegram-message-more',
 'onContextMenu','onPointerDown','onPointerUp','<ConfirmDialog'])
 assert.ok(direct.includes(token),'Private messaging interaction missing '+token);
assert.ok(media.includes("storage.from('dli-chat-files')")&&
 media.includes('dli_direct_authorise_file_review'),'Private media needs server authorization');
for(const token of ['role="dialog"','aria-modal="true"','onClose',
 "event.key==='Escape'",'document.body.style.overflow','function ConfirmDialog'])
 assert.ok(modal.includes(token),'Accessible modal contract missing '+token);
assert.ok(alerts.includes("from('dli_enrollment_requests')")&&
 alerts.includes("from('dli_tutor_payout_proofs')"),'Keep operational finance alerts');
assert.ok(policies.includes("role==='student'&&!hasStudentAccess"),
 'Keep approved-access enforcement for the single Student role');
for(const token of ['--rd-canvas:','--rd-surface:','--rd-text:','--rd-muted:',
 '[data-theme="dark"]','@media(max-width:767px)'])
 assert.ok(css.includes(token),'Unified responsive theme token missing '+token);
assert.ok(baseCss.includes('attr(data-label)'),'Keep responsive table labels');
assert.ok(design.includes('prefers-reduced-motion'),'Honor reduced-motion preferences');
console.log('Q72 unified UI, authentication, permissions, class resources, private media and accessible dialog checks passed.');
