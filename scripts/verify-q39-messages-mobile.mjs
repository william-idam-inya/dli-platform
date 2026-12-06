#!/usr/bin/env node
// Q39: mobile Messaging layout / safeguarding UX. No network, user data or auth secrets.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const view=read('src/pages/DirectMessagesPage.tsx');
const css=read('src/pages/DirectMessagesPage.css');
const globalStyles=read('src/styles.css');
for(const item of [
 '<details className="dli-direct-safety">',
 '<summary>',
 'Messaging safety &amp; permissions',
 'dli-direct-safety-body',
 'Students, tutors and other staff may message DLI Founder, Admin and Assistant Admin.',
 'Founder/Admin oversight is separately audited',
 'Subject-group chats are paused',
 '<ShieldCheck size={18}',
 'dli-direct-layout',
])assert.ok(view.includes(item),'Mobile Messaging safety/header feature missing: '+item);
assert.ok(!view.includes('module-page-hero dli-direct-hero')&&
 !view.includes('dli-direct-alerts-button')&&
 !view.includes('Role based updates are available in'),
 'Messages must not duplicate the shared title, profile alert setting, or Broadcasts tab');
assert.ok(!view.includes('className="module-notice"'),
 'The full open safeguarding banner must not block the chat list by default');
for(const item of [
 '@media(max-width:800px)',
 '.dli-direct-layout',
 '.dli-direct-safety>summary',
 'min-height:44px',
 ':focus-visible',
 'overflow-wrap:break-word',
 'max-width:100%',
 'min-width:0'
])assert.ok(css.includes(item),'Responsive Messaging header/disclosure CSS missing: '+item);
assert.ok(globalStyles.includes('.module-page-hero'),
 'Shared module styling must remain intact for other dashboard pages');
assert.ok(read('src/pages/MemberProfilePage.tsx').includes('<BrowserAlertPermission/>'),
 'Browser notification opt-in remains available in the profile settings');
assert.ok(view.includes("supabase.rpc('dli_new_direct_directory')"),
 'Role-safe new chat filtering must remain unaffected');
assert.ok(!view.includes('dli-live-call-actions')&&!view.includes('calling.start('),
 'Private messaging must not expose unmonitored phone or video calling');
console.log('Q39 Messaging mobile heading, collapsed safeguarding, and no-call UI checks passed.');
