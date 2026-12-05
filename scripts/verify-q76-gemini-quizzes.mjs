#!/usr/bin/env node
// Q76 archive contract: retire the custom quiz submission UI while preserving historical DB safeguards.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const hub=read('src/pages/LearningHubPage.tsx');
const classes=read('src/pages/ClassesWorkspacePage.tsx');
const app=read('src/App.tsx');
const migration=read('supabase/migrations/20261126113314_stage_q76_gemini_quiz_links_and_private_results.sql');
const manifest=JSON.parse(read('scripts/migration-integrity-manifest.json'));
assert.ok(!existsSync(new URL('../src/pages/QuizPage.tsx',import.meta.url))&&
 !existsSync(new URL('../src/pages/QuizPage.css',import.meta.url))&&
 !hub.includes("import('./QuizPage')"),
 'The custom quiz link, screenshot submission and review module must stay retired');
assert.ok(hub.includes("params.get('tab')==='quizzes'")&&hub.includes("const classId=params.get('class')")&&
 hub.includes('/study?class=')&&
 app.includes('<Route path="/quizzes" element={<Navigate to="/study" replace/>}/>')&&
 classes.includes("'/study?class='+encodeURIComponent(group.id)")&&classes.includes('Drive resources')&&
 !classes.includes('Study resources')&&(classes.match(/\/study\?class=/g)??[]).length===1,
 'Legacy quiz navigation must return learners to the authorized subject Drive cards');
for(const token of ['create table public.dli_external_quizzes',
 'create table public.dli_external_quiz_submissions',
 'alter table public.dli_external_quizzes enable row level security',
 'alter table public.dli_external_quiz_submissions enable row level security',
 'create policy dli_external_quiz_submission_read'])
 assert.ok(migration.includes(token),'Retain the historical Q76 data and RLS policy: '+token);
assert.ok(manifest.entries.some(x=>x.file==='20261126113314_stage_q76_gemini_quiz_links_and_private_results.sql'),
 'Q76 migration must remain integrity pinned so historical data is not discarded');
console.log('Q76 archive checks passed: quiz submission UI retired, Drive routing retained, historical data/RLS migration preserved.');
