#!/usr/bin/env node
// Q50 retirement check: no in-app media client remains or can issue credentials.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const app=read('src/App.tsx');
const overlayCss=read('src/mobile-overlay-resilience.css');
const modalCss=read('src/components/ModalDialog.css');
const packageJson=JSON.parse(read('package.json'));
const lock=JSON.parse(read('package-lock.json'));
const manifest=JSON.parse(read('scripts/migration-integrity-manifest.json'));
const edge=read('supabase/functions/dli-prod-realtimekit-session/index.ts');
const retirement=read('supabase/migrations/20261204152915_stage_q83_external_meeting_manual_distribution.sql');
const mediaMigration=read('supabase/migrations/20261116170000_stage_q50_prod_realtimekit_membership.sql');
const pilot=read('supabase/migrations/20261116173000_stage_q50_prod_media_admin_pilot.sql');

for(const path of [
 'src/pages/ConferenceRoomsPage.tsx','src/pages/ConferenceRoomsPage.css',
 'src/components/ProductionRealtimeKitConference.tsx',
 'src/components/ProductionRealtimeKitConference.css'
])assert.ok(!existsSync(new URL('../'+path,import.meta.url)),'Retired media UI file remains: '+path);
assert.ok(!app.includes('ConferenceRoomsPage')&&!app.includes('ProductionRealtimeKitConference'),
 'The application must not mount an in-app conference surface');
assert.ok(!overlayCss.includes('dli-call-')&&!overlayCss.includes('dli-conference-')&&
 !modalCss.includes('dli-floating-chat-root'),
 'Retired call, conference and floating-inbox presentation rules are removed');
for(const name of ['@cloudflare/realtimekit','@cloudflare/realtimekit-react','@cloudflare/realtimekit-react-ui'])
 assert.equal(packageJson.dependencies?.[name],undefined,'Remove unused conference SDK '+name);
assert.ok(!Object.keys(lock.packages).some(path=>path.startsWith('node_modules/@cloudflare/realtimekit')),
 'No RealtimeKit package may remain in the install lockfile');
assert.ok(edge.includes('status:req.method==="OPTIONS"?204:410')&&
 edge.includes('In-app video meetings are disabled'),
 'The old media credential endpoint must return a permanent disabled response');
for(const token of ['public.dli_conference_create(text,text,text,uuid)',
 'public.dli_conference_join(uuid)','public.dli_conference_action(uuid,text,uuid)',
 'public.dli_conference_send(uuid,text)','public.dli_schedule_conference(uuid,timestamptz)',
 'public.dli_prod_realtimekit_access(uuid)','from public,anon,authenticated,service_role'])
 assert.ok(retirement.includes(token),'Conference database retirement missing '+token);
for(const [file,sql] of [
 ['20261116170000_stage_q50_prod_realtimekit_membership.sql',mediaMigration],
 ['20261116173000_stage_q50_prod_media_admin_pilot.sql',pilot]
])assert.ok(manifest.entries.some(x=>x.file===file&&/^[a-f0-9]{40}$/.test(x.gitBlobSha1)),
 'Historical media migration must remain integrity pinned: '+file);
console.log('Q50 retirement checks passed: no in-app media UI or SDK; old credentials and database access are disabled.');
