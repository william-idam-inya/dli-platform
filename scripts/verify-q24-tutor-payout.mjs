#!/usr/bin/env node
// Finance privacy and manual-transfer regression checks. Static source guard only.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const migration=read('supabase/migrations/20261207110344_finance_role_privacy_and_current_rates.sql');
const programmeTerms=read('supabase/migrations/20261209034539_programme_scoped_financial_terms.sql');
const finance=read('src/pages/FinancePage.tsx');
const payroll=read('src/pages/TutorPayrollPage.tsx');
const enrolment=read('src/pages/PaidEnrollmentPage.tsx');
const privateClasses=read('src/pages/PrivateClassesPage.tsx');
const roles=read('src/auth/permissions.ts');
const bell=read('src/components/WorkspaceNotificationBell.tsx');

for(const token of [
 'create table public.dli_current_finance_rates',
 'enable row level security',
 'dli_current_finance_rates_role_read',
 "audience_role=private.current_role()::text",
 "('student','dli_online_comprehensive'",
 "'tutor',null,null,null,5000,2000",
 'dli_paid_plan_owner_admin_history_read',
 'dli_paid_plan_revision_owner_admin_history_read',
 'revoke insert,update,delete on public.dli_paid_plan_settings',
 'payroll_overrides_finance_read',
 'payroll_confirmations_finance_read',
 'dli_tutor_terms_owner_admin_history_read',
 'tutor_bank_read',
 'payout_receipt_read',
 'dli_manual_tutor_payments',
 'dli_manual_tutor_payment_read',
 'dli_manual_tutor_payment_insert',
 'dli_manual_tutor_payment_guard',
 'dli_manual_tutor_payment_audit',
 'dli_tutor_acknowledge_manual_payment',
 'revoke all on function public.dli_payroll_snapshot(date)',
 'public.dli_payroll_history(date)',
 'dli_paid_plan_owner_admin_history_read',
 'finance_reviews_write_scoped',
 "private.current_role()='owner'::public.dli_role",
 'bank_read',
]) assert.ok(migration.toLowerCase().includes(token.toLowerCase()),'Missing database restriction: '+token);

const oldProofGrant=migration.match(/grant select\s*\([\s\S]*?\) on public\.dli_tutor_payout_proofs/i)?.[0]??'';
assert.ok(oldProofGrant,'Legacy payout history must grant only selected columns');
assert.doesNotMatch(oldProofGrant,/engagement_key|cycle_number|due_on/i,'Legacy forecast fields are not returned by the table API');
assert.ok(!payroll.includes("rpc('dli_payroll_snapshot'"),'No generated payroll forecast is called');
assert.ok(!payroll.includes('due_on')&&!payroll.includes('cycle_number'),'Tutor view omits retired legacy forecast fields');
assert.ok(!payroll.includes("from('dli_current_finance_rates')")&&payroll.includes("from('dli_manual_tutor_payments')"));
assert.ok(payroll.includes('Approve completed transfer')&&payroll.includes('does not send money'));
assert.ok(payroll.includes('Scheduled payout')&&payroll.includes('Bank transfer date')&&payroll.includes('Payout month'));
assert.ok(!enrolment.includes("from('dli_current_finance_rates')")&&enrolment.includes("rpc('dli_enrolment_programme_fee'"));
assert.ok(!enrolment.includes('cost:7000'),'Student fee is not hard-coded in the browser');
assert.ok(privateClasses.includes("from('programmes')")&&privateClasses.includes('programme_id')&&
 !privateClasses.includes('paidLearningPlans'),
 'Assigned student fees use a selected DLI programme and never the retired historical price list');
assert.ok(privateClasses.includes('canManageFinance')&&privateClasses.includes("account?.role==='admin'"));
assert.match(finance,/if \(account\?\.role !== 'owner' && account\?\.role !== 'admin'\) return null;[\s\S]*<ProgrammeTuitionEditor\s*\/>/,
 'The programme tuition editor is available to admins and owners');
assert.ok(programmeTerms.includes('delete from public.dli_program_tutor_compensation')&&
 programmeTerms.includes('drop table public.dli_current_finance_rates')&&
 programmeTerms.includes('dli_admin_create_programme_with_terms')&&
 programmeTerms.includes('student_monthly_ngn'));
assert.ok(!finance.includes('<PaidPlanSettings/>'),'Legacy plan editor is no longer mounted');
assert.ok(!existsSync(new URL('../src/pages/FinanceReviewPage.tsx',import.meta.url)));
assert.ok(roles.includes("'/payroll': ['owner','admin','tutor']"));
assert.ok(!roles.includes("'/finance/reviews':"));
assert.ok(roles.includes("'/reports': ['owner', 'admin']"));
assert.ok(bell.includes('canReviewPayments')&&bell.includes('financeStaff'));
assert.ok(!existsSync(new URL('../src/components/TutorPayoutWorkflow.tsx',import.meta.url)));
assert.ok(!existsSync(new URL('../src/components/PaidPlanSettings.tsx',import.meta.url)));
assert.ok(!existsSync(new URL('../src/pages/DliTutorCompensation.tsx',import.meta.url)));
console.log('Finance checks passed: programme-scoped terms, manual actual transfers, restricted admin scope, and retired forecast UI.');
