#!/usr/bin/env node
// Q41: the redesigned interface removes spotlight tours and retains core navigation/access.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const shell=read('src/components/AppShell.tsx');
const nav=read('src/data/navigation.ts');
const workspace=read('src/components/WorkspacePage.tsx');
const app=read('src/App.tsx');
const classes=read('src/pages/ClassesWorkspacePage.tsx');
const hub=read('src/pages/LearningHubPage.tsx');
for(const marker of ['Overview','People','Academics','Timetable','Finance','Messages & Support','Activity Log'])
 assert.ok(nav.includes("label:'"+marker+"'"),'Primary workspace missing '+marker);
assert.equal((nav.match(/path:'\//g)||[]).length,7,'Keep exactly seven primary workspaces');
assert.ok(shell.includes('<GlobalSearch/>')&&
 !shell.slice(shell.indexOf('<header className="redesign-topbar">'),shell.indexOf('<AnnouncementTicker/>')).includes('GlobalSearch')&&
 !shell.includes('DliMessageBadge')&&
 shell.includes('WorkspaceNotificationBell')&&shell.includes('redesign-page-title')&&
 shell.includes('redesign-account-dropdown')&&app.includes('to="/communications?tab=messages"'),
 'The compact title/profile/alerts header should keep communications reachable without duplicate shortcuts');
assert.ok(workspace.includes('canAccessPath(account.role,view.sourcePath,account.hasStudentAccess)'),
 'Workspace tabs must preserve their source role permissions');
assert.ok(app.includes('path="/quizzes" element={<Navigate to="/study" replace/>}')&&
 classes.includes("'/study?class='+encodeURIComponent(group.id)")&&
 classes.includes('Drive resources')&&!classes.includes('Study resources')&&
 hub.includes("params.get('tab')==='quizzes'")&&
 app.includes('to="/academics?tab=classes"'),
 'Legacy quiz destinations must resolve to subject Drive resources while the class catalog remains reachable');
assert.ok(!shell.includes('GuidedTour')&&!shell.includes('dli-tour-replay')&&
 !shell.includes('Replay tour'),'Retired tour and replay UI must remain absent');
console.log('Q41 removed spotlight tour and mapped legacy quiz links to the subject resource workflow.');
