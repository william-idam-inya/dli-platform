#!/usr/bin/env node
// Q54's historical call-delivery implementation is superseded by the
// calls-disabled release gate; Google Meet remains the supported route.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const manifest=JSON.parse(read('scripts/migration-integrity-manifest.json'));
const disabled=read('supabase/migrations/20261126093000_disable_unmonitored_calling.sql');
const meetings=read('src/pages/MeetingsPage.tsx');
const reminder=read('src/components/ClassReminderBanner.tsx');
const messagePage=read('src/pages/DirectMessagesPage.tsx');
for(const file of ['src/components/CallProvider.tsx','src/lib/useDirectPeerCall.ts',
 'src/components/DirectCallOverlay.tsx','src/lib/callRingtone.ts'])
 assert.ok(!existsSync(new URL('../'+file,import.meta.url)),`Retired calling source remains: ${file}`);
for(const text of ['REVOKE SELECT ON TABLE public.dli_call_inbox_events',
 'REVOKE SELECT ON TABLE public.dli_call_history','DROP POLICY IF EXISTS dli_q37_call_inbox_receive'])
 assert.ok(disabled.includes(text),'Calls-disabled migration is missing '+text);
assert.ok(!messagePage.includes('useDliCalls')&&!messagePage.includes('calling.start('),
 'Private messages must not mount the retired call UI');
assert.ok(meetings.includes('href={m.meet_url}')&&reminder.includes('href={meeting.meet_url}'),
 'One-click Google Meet and class reminders remain available');
for(const file of ['20261117164000_stage_q54_durable_call_delivery.sql',
 '20261126093000_disable_unmonitored_calling.sql'])
 assert.ok(manifest.entries.some(x=>x.file===file&&/^[a-f0-9]{40}$/.test(x.gitBlobSha1)),
  'Historical and retirement migrations must stay hash-pinned: '+file);
console.log('Q54 historical call delivery is safely superseded; call access is disabled and Google Meet is preserved.');
