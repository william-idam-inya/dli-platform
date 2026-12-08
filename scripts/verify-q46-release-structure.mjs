#!/usr/bin/env node
/** Q46 structural role/navigation checks; no credentials or database calls. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const nav=read('src/data/navigation.ts');
const permissions=read('src/auth/permissions.ts');
const app=read('src/App.tsx');
const shell=read('src/components/AppShell.tsx');
const workspace=read('src/components/WorkspacePage.tsx');
const css=read('src/editorial-platform.css');
const baseCss=read('src/redesign.css');
const calls=read('supabase/migrations/20261116101500_stage_q45_call_role_masking.sql');
const paths=[...nav.matchAll(/path:'([^']+)'/g)].map(m=>m[1]);
assert.equal(paths.length,7,'Primary navigation must have exactly seven destinations');
assert.equal(new Set(paths).size,7,'Workspace destinations must be unique');
for(const path of paths)assert.ok(app.includes(`path="${path}"`),'Workspace route missing '+path);
assert.ok(permissions.includes("role==='student'&&!hasStudentAccess")&&
 permissions.includes("student: 'Student'"),
 'Keep one Student role with approved-access enforcement');
assert.ok(!permissions.includes("'finance_officer'"),'Retired Finance Officer role must not return');
assert.ok(workspace.includes('canAccessPath(account.role,view.sourcePath,account.hasStudentAccess)'),
 'Each tab must preserve its original access rule');
for(const path of ['/study','/classes','/communications'])
 assert.ok(permissions.includes(`'${path}'`),'Preserve student access to '+path);
for(const legacy of ['/announcements','/communications/reminders','/cohorts','/quizzes'])
 assert.ok(app.includes(`path="${legacy}"`),'Legacy bookmark needs a safe redirect: '+legacy);
for(const item of ['Sidebar','WorkspaceNotificationBell','AnnouncementTicker',
 'ClassReminderBanner','redesign-page-title','ProfileAvatar','{children}'])
 assert.ok(shell.includes(item),'Required shared-shell feature missing '+item);
assert.ok(!shell.includes('WorkspaceFocus')&&!shell.includes('dli-workspace-trigger-row'),
 'Do not render global panel shortcuts or hide page content behind them');
assert.ok(shell.includes('<GlobalSearch/>')&&
 !shell.slice(shell.indexOf('<header className="redesign-topbar">'),shell.indexOf('<AnnouncementTicker/>')).includes('GlobalSearch')&&
 !shell.includes('DliMessageBadge'),
 'Do not put duplicate search/message controls in the compact header');
assert.ok(!shell.includes('DliNoticeCenter')&&!shell.includes('GuidedTour')&&
 !shell.includes('FloatingMessenger')&&!shell.includes('QuickMenu'),
 'Retired duplicate navigation and announcement/overlay surfaces must stay removed');
for(const token of ['--rd-sidebar-width: 232px','--rd-header-height: 62px',
 '[data-theme="dark"]','[data-dli-theme="student"]','[data-dli-theme="tutor"]',
 '[data-dli-theme="admin"]','[data-dli-theme="assistant-admin"]','[data-dli-theme="founder"]',
 '@media(max-width:767px)','@media(max-width:390px)'])
 assert.ok(css.includes(token),'Responsive design contract missing '+token);
assert.ok(baseCss.includes('attr(data-label)'), 'Retain mobile data labels on responsive tables');
assert.ok(calls.includes('v_sender_name:=v_sender_role_label')&&
 calls.includes("v_recipient_role IN ('tutor','student')"),
 'Server-side role masking on call-related records must remain in place');
console.log('Q46 unified routes, approved Student access, legacy redirects, responsive role themes and server identity safeguards verified.');
