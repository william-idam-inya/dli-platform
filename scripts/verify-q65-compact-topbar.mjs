#!/usr/bin/env node
// Q65: compact role-aware topbar and dedicated announcements/reminder banners.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const shell=read('src/components/AppShell.tsx');
const css=read('src/redesign.css')+'\n'+read('src/editorial-platform.css');
const main=read('src/main.tsx');
const identity=read('src/lib/environmentPolicy.ts');
const auth=read('src/auth/AuthProvider.tsx');
const bell=read('src/components/WorkspaceNotificationBell.tsx');
for(const token of ['WorkspaceNotificationBell','AnnouncementTicker','ClassReminderBanner',
 'ProfileAvatar','redesign-page-title','redesign-profile-label','redesign-account-dropdown','My Profile','Settings','Sign out',
 "updatePreferredTheme(next?'dark':'light')"])
 assert.ok(shell.includes(token),'Compact topbar control missing '+token);
assert.ok(css.includes('--rd-header-height:56px')&&css.includes('redesign-topbar')&&
 css.includes('redesign-page-title')&&css.includes('redesign-profile-label'),'Compact topbar geometry missing');
assert.ok(shell.includes('<GlobalSearch/>')&&
 !shell.slice(shell.indexOf('<header className="redesign-topbar">'),shell.indexOf('<AnnouncementTicker/>')).includes('GlobalSearch')&&
 !shell.includes('DliMessageBadge'),'Search stays in the sidebar; no search/message shortcut is in the title/profile/bell header');
assert.ok(bell.includes('dli_enrollment_requests')&&bell.includes('dli_tutor_payout_proofs'),
 'Only scoped payment and tutor operational alerts should remain in the bell');
assert.ok(!shell.includes('DliNoticeCenter')&&shell.includes('AnnouncementTicker')&&
 !shell.includes('FloatingMessenger')&&!shell.includes('QuickMenu'),
 'The persistent role ticker stays while retired notices, floating chat and extra menus stay out');
assert.ok(identity.includes('const mismatch = expectedKind')&&auth.includes('auth.getUser()'),
 'Retain deployment identity and authenticated-member checks');
assert.ok(main.includes("import './redesign.css'")&&main.includes("import './editorial-platform.css'"));
console.log('Q65 compact role header, broadcast/reminder banners, operational alerts and account menu verified.');
