#!/usr/bin/env node
// Q76 static contract for external quiz links and private result review.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const page=read('src/pages/QuizPage.tsx');
const migration=read('supabase/migrations/20261126113314_stage_q76_gemini_quiz_links_and_private_results.sql');
const manifest=JSON.parse(read('scripts/migration-integrity-manifest.json'));
for(const token of ['Add a Gemini-created quiz','secureQuizUrl','dli_external_quizzes',
 'dli_external_quiz_submissions','dli-quiz-results','Screenshot of result',
 'Send result for review','markReviewed','reviewed_by','createSignedUrl(path,120)'])
 assert.ok(page.includes(token),'External quiz flow is missing '+token);
assert.ok(!page.includes('correct_answer')&&!page.includes('quiz_questions')&&
 !page.includes('dli_quiz_questions'),
 'Quiz questions and answer keys must remain in the external provider');
for(const token of ['public.dli_external_quizzes','public.dli_external_quiz_submissions',
 "private.can_edit_dli_offering(q.offering_id)",'student_id=(select auth.uid())',
 "values('dli-quiz-results','dli-quiz-results',false,5242880",
 "bucket_id='dli-quiz-results'",'storage.foldername(name)',
 'dli_quiz_result_upload','dli_quiz_result_read'])
 assert.ok(migration.includes(token),'Private quiz result safeguard is missing '+token);
assert.ok(manifest.entries.some(x=>x.file==='20261126113314_stage_q76_gemini_quiz_links_and_private_results.sql'),
 'Q76 migration must remain integrity pinned');
console.log('Q76 checks passed: Gemini quiz links, private student screenshots, and tutor/admin review.');
