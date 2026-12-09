#!/usr/bin/env node
// Q65: compact role-aware topbar and notifications and class reminders.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const shell=read('src/components/AppShell.tsx');
const css=read('src/redesign.css')+'\n'+read('src/editorial-platform.css');
const main=read('src/main.tsx');
const identity=read('src/lib/environmentPolicy.ts');
const auth=read('src/auth/AuthProvider.tsx');
const bell=read('src/components/WorkspaceNotificationBell.tsx');
for(const token of ['WorkspaceNotificationBell','ClassReminderBanner',
 'ProfileAvatar','redesign-page-title','redesign-account-dropdown','My Profile','Settings','Sign out',
 "updatePreferredTheme(next?'dark':'light')"])
 assert.ok(shell.includes(token),'Compact topbar control missing '+token);
assert.ok(css.includes('--rd-header-height:56px')&&css.includes('redesign-topbar')&&
 css.includes('redesign-page-title')&&css.includes('redesign-avatar-trigger'),'Compact topbar geometry missing');
assert.ok(shell.includes('<GlobalSearch/>')&&
 !shell.slice(shell.indexOf('<header className="redesign-topbar">'),shell.indexOf('</header>')).includes('GlobalSearch')&&
 !shell.includes('DliMessageBadge'),'Search stays in the sidebar; no search/message shortcut is in the title/profile/bell header');
assert.ok(bell.includes('dli_enrollment_requests')&&bell.includes('dli_manual_tutor_payments')&&bell.includes('in_app_announcements'),
 'The bell combines scoped payment alerts and role broadcasts');
assert.ok(!shell.includes('DliNoticeCenter')&&!shell.includes('redesign-topbar-center')&&
 !shell.includes('FloatingMessenger')&&!shell.includes('QuickMenu'),
 'The only update control is the notification pill beside the avatar');
assert.ok(identity.includes('const mismatch = expectedKind')&&auth.includes('auth.getUser()'),
 'Retain deployment identity and authenticated-member checks');
assert.ok(main.includes("import './redesign.css'")&&main.includes("import './editorial-platform.css'"));
console.log('Q65 compact role header, broadcast notifications and class reminders, operational alerts and account menu verified.');
