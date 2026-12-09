#!/usr/bin/env node
// Q75 source guard: student plan, programme-scoped fees and programme wording.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const enrol=read('src/pages/PaidEnrollmentPage.tsx');
const finance=read('src/pages/FinancePage.tsx');
const tutor=read('src/pages/TutorPayrollPage.tsx');
const migration=read('supabase/migrations/20261209034539_programme_scoped_financial_terms.sql');
const originalFinance=read('supabase/migrations/20261207110344_finance_role_privacy_and_current_rates.sql');
const legacy=JSON.parse(read('src/data/paidLearningPlans.json'));
const original=read('supabase/migrations/20261126110000_stage_q75_dli_online_comprehensive_tutorial.sql');
assert.ok(enrol.includes("id:'dli_online_comprehensive',name:'DLI-ONLINE Comprehensive JAMB / WAEC / NECO Tutorial'"));
assert.ok(enrol.includes("useState('dli_online_comprehensive')"));
assert.ok(!enrol.includes("from('dli_current_finance_rates')")&&
 enrol.includes("rpc('dli_enrolment_programme_fee'")&&enrol.includes('programmeFee'));
assert.ok(!enrol.includes('cost:7000'),'Current student price is not embedded in JavaScript');
for(const phrase of ['1 December 2026','Tuesday, Wednesday and Friday, 7–10 PM WAT',
 'Friday includes a one-hour assessment',
 'English Language, Physics and Chemistry','Mathematics and Biology',
 'two hours weekly','five-question quiz','practical LIVEBOARD assessment',
 "assignment instructions are provided through each class's authorised Google Drive folder"])
 assert.ok(enrol.includes(phrase),'Student programme details missing: '+phrase);
assert.ok(!enrol.includes('Saturday classes are free'),'Retired free-class access is not advertised');
assert.ok(!finance.includes("from('dli_current_finance_rates')"));
assert.ok(finance.includes('Programme financial terms'));
assert.ok(tutor.includes('tutor_per_class_ngn')&&tutor.includes('tutor_data_allowance_monthly_ngn'));
assert.ok(tutor.includes('does not calculate amounts owed or future payment dates'));
assert.ok(migration.includes('drop table public.dli_current_finance_rates'));
assert.ok(migration.includes('student_monthly_ngn > 0'));
assert.ok(migration.includes('private.dli_enrolment_apply_v2'));
assert.ok(migration.includes('where terms.programme_id = p_programme'));
assert.ok(migration.includes('dli_admin_create_programme_with_terms'));
assert.ok(originalFinance.includes('revoke all on function public.dli_payroll_snapshot(date)'));
assert.ok(original.includes("if p_plan <> 'dli_online_comprehensive' then"));
assert.equal(legacy.state,'internal_reference_only');
assert.equal(legacy.effectiveForBilling,false);
assert.equal(legacy.automaticCollectionsEnabled,false);
assert.equal(legacy.tutorPayoutsEnabled,false);
console.log('Q75 checks passed: current fee is server-sourced, legacy prices are archival, and only approved per-role terms are shown.');
