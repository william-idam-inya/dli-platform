#!/usr/bin/env node
// Q36: source-verified, read-only regression checks; no production credentials.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const chat=read('src/pages/DirectMessagesPage.tsx');
const theme=read('src/editorial-platform.css');
const main=read('src/main.tsx');
const shell=read('src/components/AppShell.tsx');
const sql=read('supabase/migrations/20261115230000_stage_q36_new_direct_contact_directory.sql');
const manifest=JSON.parse(read('scripts/migration-integrity-manifest.json'));
for(const part of [
 "supabase.rpc('dli_direct_directory')",
 "supabase.rpc('dli_new_direct_directory')",
 'newConversationContacts.filter',
 'existingPeerIds',
 'setNewContacts(previous=>previous.filter',
 'You already have active conversations with all available contacts.',
 'View existing conversations',
 '!newDirectoryVerified',
])assert.ok(chat.includes(part),'New-chat filtering missing: '+part);
assert.ok(!existsSync(new URL('../src/components/WorkspaceFocus.tsx',import.meta.url))&&
 !existsSync(new URL('../src/components/WorkspaceFocus.css',import.meta.url))&&
 !shell.includes('WorkspaceFocus')&&!main.includes('WorkspaceFocus.css')&&shell.includes('{children}'),
 'Keep authorized workspace sections inline without a second global section-navigation row');
assert.ok(theme.includes('position: relative')&&theme.includes('isolation: isolate')&&
 theme.includes('.dli-redesign .page-content :is(.panel,.ref-surface,.module-card)'),
 'Editorial shell must own stacking and role-aware card surfaces');
for(const role of ['free-student','paid-student','tutor','admin','assistant-admin','founder'])
 assert.ok(theme.includes(`data-dli-theme="${role}"`),'Role canvas missing: '+role);
assert.ok(theme.includes(':root[data-theme="dark"] .dli-redesign')&&theme.includes('.redesign-mobile-drawer'),
 'Editorial shell must retain dark mode and mobile drawer styling');
assert.ok(!main.includes("import './q36-workspace-theme.css'")&&
 !existsSync(new URL('../src/q36-workspace-theme.css',import.meta.url)),
 'Retired blue shell theme must not remain in the active app');
for(const part of [
 'CREATE FUNCTION public.dli_new_direct_directory()',
 'public.dli_direct_directory()',
 'NOT EXISTS',
 'public.dli_direct_threads',
 'SECURITY INVOKER',
 'REVOKE ALL',
 'TO authenticated'
])assert.ok(sql.includes(part),'New-chat RLS contract missing: '+part);
assert.ok(!sql.includes('DELETE FROM')&&!sql.includes('DROP POLICY'),'Historical chats and policies must remain unchanged');
assert.ok(manifest.entries.some(x=>x.file==='20261115230000_stage_q36_new_direct_contact_directory.sql'&&/^[0-9a-f]{40}$/.test(x.gitBlobSha1)));
console.log('Q36 direct contacts, inline workspace, editorial role canvases and migration contract verified.');
