#!/usr/bin/env node
// Unified DLI workspace regression checks; local-only, no account or network access.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const shell=read('src/components/AppShell.tsx');
const nav=read('src/data/navigation.ts');
const app=read('src/App.tsx');
const css=read('src/editorial-platform.css');
const overview=read('src/pages/DashboardPage.tsx');
const workspace=read('src/components/WorkspacePage.tsx');
const inbox=read('src/pages/DirectMessagesPage.tsx');
for(const token of ['<WorkspaceNotificationBell/>','function Sidebar','<Sidebar collapsed=',
 'redesign-account-dropdown','desktop-sidebar','redesign-mobile-menu',
 'redesign-page-title','<AnnouncementTicker/>','<ClassReminderBanner/>'])
 assert.ok(shell.includes(token),'Unified app shell missing '+token);
assert.ok(shell.includes('<GlobalSearch/>')&&
 !shell.slice(shell.indexOf('<header className="redesign-topbar">'),shell.indexOf('<AnnouncementTicker/>')).includes('GlobalSearch')&&
 !shell.includes('DliMessageBadge'),
 'The compact title header must not grow duplicate search or message shortcuts');
assert.ok(!shell.includes('QuickMenu')&&!shell.includes('FloatingMessenger')&&
 !shell.includes('DliAnnouncementTicker')&&!shell.includes('dli-primary-tabs'),
 'Legacy navigation and app surfaces must not return');
assert.ok(nav.includes("path:'/activity'")&&nav.includes("path:'/timetable'"),'Canonical workspaces missing');
for(const view of ['students','staff','invites','classes','setup','weekly','meet','overview','plans','payroll','approvals','messages','broadcasts','support','reports','changes'])
 assert.ok(app.includes("id:'"+view+"'"),'Missing role-filtered workspace view '+view);
for(const token of ['canAccessPath(account.role,view.sourcePath,account.hasStudentAccess)',
 'selected.to','replace'])assert.ok(workspace.includes(token),'Tab permissions/legacy selection missing '+token);
for(const token of ['.dli-dashboard-grid','grid-template-columns:repeat(2,minmax(0,1fr))',
 '@media(max-width:767px)','background:var(--rd-surface)',
 '[data-dli-theme="founder"]'])
 assert.ok(css.includes(token),'Redesign style requirement missing '+token);
assert.ok(!overview.includes('DliDashboardAnnouncements')&&!overview.includes('DliUpcomingMeetings'),
 'Overview must not be a wall of announcement and meeting widgets');
assert.ok(!app.includes('InAppAnnouncementsPage')&&!app.includes('ReminderPlannerPage'),
 'Retired announcement/reminder screens must not load');
assert.ok(inbox.includes('initialCompose=false'),'Private direct messaging remains available');
assert.ok(app.includes("id:'messages'")&&app.includes("id:'broadcasts'"),
 'Private messages and role-targeted broadcasts remain available in the communications workspace');
console.log('Editorial shell, role-aware workspaces, focused dashboard, broadcasts and private messages verified.');
