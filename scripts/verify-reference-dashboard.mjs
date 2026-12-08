#!/usr/bin/env node
// Q28: offline checks for the approved unified workspace dashboard.
// No authentication, production writes or generated sample counts.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const home=read('src/pages/DashboardPage.tsx');
const shell=read('src/components/AppShell.tsx');
const nav=read('src/data/navigation.ts');
const app=read('src/App.tsx');
const workspace=read('src/components/WorkspacePage.tsx');
const curriculum=read('src/pages/CohortCurriculumPage.tsx');
const setup=read('src/pages/AcademicSetupPage.tsx');
const profile=read('src/pages/MemberProfilePage.tsx');
const css=read('src/editorial-platform.css');
const baseCss=read('src/redesign.css');

assert.ok(home.includes('dli-dashboard-grid')&&home.includes('Your workspace')&&
  home.includes('Study resources')&&home.includes('communications?tab=broadcasts'),
  'Overview should offer a small set of real class, resource and communication destinations');
assert.ok(home.includes("canAccessPath(account.role,'/study',account.hasStudentAccess)")&&
  home.includes('classAccess'),
  'Dashboard resource links must follow role and approved Student access');
assert.doesNotMatch(home,/metrics\.map|redesign-kpis|68%|248 total users|18 active classes|DliDashboardAnnouncements/,
  'Overview must not show redundant or invented metrics');
assert.ok(nav.includes("path:'/academics'")&&nav.includes("path:'/timetable'")&&
  nav.includes("path:'/people'")&&nav.includes("path:'/finance'"),
  'Primary destinations should be unified workspaces');
assert.equal((nav.match(/path:'\//g)||[]).length,7,'Primary navigation should contain seven workspaces');
assert.ok(shell.includes('<GlobalSearch/>')&&
 !shell.slice(shell.indexOf('<header className="redesign-topbar">'),shell.indexOf('<AnnouncementTicker/>')).includes('GlobalSearch')&&
 !shell.includes('DliMessageBadge')&&
  shell.includes('WorkspaceNotificationBell')&&shell.includes('redesign-page-title')&&
  shell.includes('redesign-mobile-drawer'),
  'Compact shell should keep only the page title, account and alerts with responsive navigation');
assert.doesNotMatch(shell,/DliNoticeCenter|GuidedTour|FloatingMessenger|QuickMenu/,
  'Retired announcements, tours and floating widgets must not be mounted');
assert.ok(workspace.includes('canAccessPath(account.role,view.sourcePath,account.hasStudentAccess)'),
  'Workspace tabs must enforce their original source permissions');
assert.ok(app.includes("id:'classes',label:'Classes & Subjects'")&&
  app.includes('content:<CohortCurriculumPage/>')&&app.includes('<Route path="/academics"'),
  'Class, subject and course-outline management must remain connected in Academics');
assert.ok(curriculum.includes('teaching sequence')&&
  !/course outline|course_outline|pdf/i.test(curriculum),
  'Academic curriculum should keep topic sequencing without an internal course-file uploader');
assert.ok(setup.includes('submitSubject')&&setup.includes('These links are created automatically'),
  'Academic setup should keep class-created subject links interconnected');
assert.ok(profile.includes('<AppearancePreferences/>'),'Keep appearance settings accessible in Profile');
assert.ok(css.includes('--rd-sidebar-width: 232px')&&css.includes('--rd-header-height: 62px')&&
  css.includes('[data-theme="dark"]')&&baseCss.includes('data-label'),
  'Apply the shared editorial shell, dark theme and mobile table labels');
console.log('Q28 editorial dashboard, role-aware workspaces, Drive-based learning, connected academics and responsive shell verified offline.');
