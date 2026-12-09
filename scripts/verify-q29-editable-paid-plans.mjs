#!/usr/bin/env node
// Historical paid-plan records are archival; current terms are programme-scoped.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const migration=read('supabase/migrations/20261207110344_finance_role_privacy_and_current_rates.sql');
const programmeTerms=read('supabase/migrations/20261209034539_programme_scoped_financial_terms.sql');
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
assert.ok(!finance.includes("from('dli_current_finance_rates')"));
assert.ok(finance.includes('Programme financial terms'));
assert.ok(!finance.includes('<PaidPlanSettings/>'));
assert.equal(existsSync(new URL('../src/components/PaidPlanSettings.tsx',import.meta.url)),false,
 'The old client-side price editor and historical fallback are removed');
const enrolled=read('src/pages/PaidEnrollmentPage.tsx');
const tutor=read('src/pages/TutorPayrollPage.tsx');
assert.ok(enrolled.includes("rpc('dli_enrolment_programme_fee'")&&enrolled.includes('programmeFee')&&!enrolled.includes('cost:7000'));
assert.ok(tutor.includes('tutor_per_class_ngn')&&tutor.includes('tutor_data_allowance_monthly_ngn'));
assert.ok(!tutor.includes('proposed_monthly_ngn')&&!tutor.includes('due_on'));
assert.ok(tutor.includes('Payout month')&&tutor.includes('Actual transfer amount'));
assert.ok(programmeTerms.includes('delete from public.dli_program_tutor_compensation')&&programmeTerms.includes('drop table public.dli_current_finance_rates'));
console.log('Paid plan checks passed: old rates are archival, current terms are programme-scoped, and no defaults ship in the app.');
