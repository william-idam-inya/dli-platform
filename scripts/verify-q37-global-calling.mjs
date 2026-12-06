#!/usr/bin/env node
// Q37's historical call-signalling migration remains pinned, while custom
// calling UI is retired in favor of Google Meet links.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const app=read('src/components/AppShell.tsx');
const dm=read('src/pages/DirectMessagesPage.tsx');
const meetings=read('src/pages/MeetingsPage.tsx');
const reminder=read('src/components/ClassReminderBanner.tsx');
const manifest=JSON.parse(read('scripts/migration-integrity-manifest.json'));
for(const retired of [
 'src/components/CallProvider.tsx',
 'src/components/DirectCallOverlay.tsx',
 'src/lib/useDirectPeerCall.ts',
])assert.ok(!existsSync(new URL('../'+retired,import.meta.url)),
 `Retired custom calling module remains: ${retired}`);
assert.ok(!app.includes('<CallProvider>')&&!app.includes('WorkspaceFocus')&&
 app.includes('{children}'),'Shared shell renders workspace content inline without call/focus overlays');
assert.ok(!dm.includes('useDliCalls')&&!dm.includes('calling.start(')&&
 !dm.includes('<DirectCallOverlay'),'Direct messages do not mount custom calling UI');
assert.ok(meetings.includes('href={m.meet_url}')&&meetings.includes('Join Google Meet')&&
 reminder.includes('href={meeting.meet_url}')&&reminder.includes('Join Meet'),
 'Meetings and class reminders provide direct Google Meet links');
assert.ok(manifest.entries.some(x=>x.file==='20261116061000_stage_q37_global_call_signalling.sql'&&
 /^[a-f0-9]{40}$/.test(x.gitBlobSha1)),
 'Reviewed calling migration remains hash-pinned for recovery history');
console.log('Q37 custom calling is retired; Google Meet links and historical migration integrity are preserved.');
