#!/usr/bin/env node
// Q30: verify the current role-scoped assigned-fee and compensation workflows.
// Static only: no user account, financial record or production mutation.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const finance=read('src/pages/FinancePage.tsx');
const tuitionEditor=read('src/components/ProgrammeTuitionEditor.tsx');
const enrollment=read('src/pages/PaidEnrollmentPage.tsx');
const privateClasses=read('src/pages/PrivateClassesPage.tsx');
const payroll=read('src/pages/TutorPayrollPage.tsx');
const plans=JSON.parse(read('src/data/paidLearningPlans.json'));
const programmeTerms=read('supabase/migrations/20261209034539_programme_scoped_financial_terms.sql');

assert.ok(/if \(isStudent\) return/.test(finance)&&finance.includes('if (isTutor) return <TutorPayrollPage />'),
 'Student and tutor finance pages must remain role-specific');
assert.match(finance,/<ProgrammeTuitionEditor\s*\/>/);
assert.match(tuitionEditor,/<select\b[\s\S]*?<\/select>/, 'Tuition setup needs a programme selector');
assert.match(tuitionEditor,/rpc\('dli_admin_set_programme_tuition',\s*\{[^}]*p_programme_id\s*:[^}]*p_student_monthly_ngn\s*:/,
 'Save tuition by programme and amount');
assert.doesNotMatch(tuitionEditor,/authorised_users|private_student_fees|student_id|select a student/i,
 'The price editor must work without selecting or billing an individual student');
assert.match(finance,/<PrivateClassesPage\b[^>]*\bfeeLedger\b/,
 'Staff review issued fees and receipts in a separate ledger');
assert.ok(!enrollment.includes("from('dli_current_finance_rates')")&&
 enrollment.includes("rpc('dli_enrolment_programme_fee'")&&enrollment.includes("rpc('dli_apply_paid_v2'"),
 'Student fees must come from the selected programme and guarded application workflow');
assert.ok(privateClasses.includes("const roleStaff=new Set(['owner','admin','assistant_admin'])")&&
 privateClasses.includes('My tuition')&&
 privateClasses.includes('Payment verified during enrolment')&&
 privateClasses.includes('dli_issue_tuition_renewal')&&
 privateClasses.includes('dli_admin_update_assigned_student_fee')&&
 privateClasses.includes("permanentlyDeleteAdminRecord('private_student_fee'")&&
 !privateClasses.includes("from('private_student_fees').insert")&&
 !privateClasses.includes('Assign programme fee to selected Student'),
 'Programme tuition appears automatically and preserves renewals and legacy billing controls');
assert.ok(payroll.includes("account?.role === 'tutor'")&&
 payroll.includes("rpc('dli_my_program_tutor_compensation'")&&
 payroll.includes('programmeCompensation.map')&&
 payroll.includes('No programmes assigned yet.'),
 'Tutor compensation must be shown only for the tutor’s own programme assignments');
assert.ok(plans.plans.find(p=>p.id==='group_5_science')?.name==='Group of 5 Students');
assert.ok(programmeTerms.includes('dli_admin_create_programme_with_terms')&&
 programmeTerms.includes('delete from public.dli_program_tutor_compensation')&&
 programmeTerms.includes('drop table public.dli_current_finance_rates')&&
 programmeTerms.includes('student_monthly_ngn'),
 'Finance terms must be saved per programme with no global defaults');
assert.ok(!finance.includes('<PaidPlanSettings/>')&&
 !existsSync(new URL('../src/components/PaidPlanSettings.tsx',import.meta.url)),
 'Do not reintroduce the retired client-side historical price editor');
console.log('Q30 assigned student fees, role-specific tutor terms, programme pricing and retired price-editor safeguards verified.');
