#!/usr/bin/env node
// Historical paid-plan records are retained read-only; current rates use role-scoped API rows.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const migration=read('supabase/migrations/20261207110344_finance_role_privacy_and_current_rates.sql');
const finance=read('src/pages/FinancePage.tsx');
const reference=JSON.parse(read('src/data/paidLearningPlans.json'));
assert.equal(reference.state,'internal_reference_only');
assert.equal(reference.effectiveForBilling,false);
assert.equal(reference.automaticCollectionsEnabled,false);
assert.equal(reference.tutorPayoutsEnabled,false);
for(const token of [
 'dli_current_finance_rates_role_read',
 "audience_role='student'",
 "audience_role='tutor'",
 'dli_paid_plan_owner_admin_history_read',
 'dli_paid_plan_revision_owner_admin_history_read',
 'revoke insert,update,delete on public.dli_paid_plan_settings',
]) assert.ok(migration.toLowerCase().includes(token.toLowerCase()),'Historical/current rate rule missing: '+token);
assert.ok(finance.includes("from('dli_current_finance_rates')"));
assert.ok(finance.toLowerCase().includes('historical group and private plan records'));
assert.ok(!finance.includes('<PaidPlanSettings/>'));
assert.equal(existsSync(new URL('../src/components/PaidPlanSettings.tsx',import.meta.url)),false,
 'The old client-side price editor and historical fallback are removed');
const enrolled=read('src/pages/PaidEnrollmentPage.tsx');
const tutor=read('src/pages/TutorPayrollPage.tsx');
assert.ok(enrolled.includes('student_monthly_ngn')&&!enrolled.includes('cost:7000'));
assert.ok(tutor.includes('tutor_per_class_ngn')&&tutor.includes('tutor_data_allowance_monthly_ngn'));
assert.ok(!tutor.includes('proposed_monthly_ngn')&&!tutor.includes('due_on'));
console.log('Paid plan checks passed: old rates are archival, current terms are role-scoped, and no forecast defaults ship in the app.');
