#!/usr/bin/env node
// Q36: source-verified, read-only regression checks; no production credentials.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const chat=read('src/pages/DirectMessagesPage.tsx');
const theme=read('src/q36-workspace-theme.css');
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
for(const part of [
 ".app-layout", "url('/dli-mark.svg')", ".desktop-sidebar", ".topbar",
 ".page-content", "data-theme='dark'", "prefers-reduced-transparency"
])assert.ok(theme.includes(part),'Shared visual system missing: '+part);
assert.ok(main.includes("import './q36-workspace-theme.css'"),'Global layout theme not loaded');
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
console.log('Q36 new contacts, artwork, inline workspace and migration contract checks passed.');
