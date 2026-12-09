#!/usr/bin/env node
// Q30: verify the current role-scoped assigned-fee and compensation workflows.
// Static only: no user account, financial record or production mutation.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const finance=read('src/pages/FinancePage.tsx');
const enrollment=read('src/pages/PaidEnrollmentPage.tsx');
const privateClasses=read('src/pages/PrivateClassesPage.tsx');
const payroll=read('src/pages/TutorPayrollPage.tsx');
const plans=JSON.parse(read('src/data/paidLearningPlans.json'));
const programmeTerms=read('supabase/migrations/20261209103000_programme_scoped_financial_terms.sql');

assert.ok(finance.includes('if(isStudent)return')&&finance.includes('if(isTutor)return <TutorPayrollPage/>'),
 'Student and tutor finance pages must remain role-specific');
assert.ok(!enrollment.includes("from('dli_current_finance_rates')")&&
 enrollment.includes("rpc('dli_enrolment_programme_fee'")&&enrollment.includes("rpc('dli_apply_paid_v2'"),
 'Student fees must come from the selected programme and guarded application workflow');
assert.ok(privateClasses.includes("const roleStaff=new Set(['owner','admin','assistant_admin'])")&&
 privateClasses.includes('Student\'s individual billing record')&&
 privateClasses.includes('Assigned amount in naira (₦)')&&
 privateClasses.includes('Assign programme fee to selected Student')&&privateClasses.includes('My assigned fees')&&
 privateClasses.includes('dli_admin_update_assigned_student_fee')&&
 privateClasses.includes("permanentlyDeleteAdminRecord('private_student_fee'"),
 'Staff-assigned student fees and the student-only billing view must remain available');
assert.ok(payroll.includes("account?.role==='tutor'")&&
 payroll.includes("rpc('dli_my_program_tutor_compensation'")&&
 payroll.includes('programmeCompensation.map')&&
 payroll.includes('No programme has been assigned to you yet. Programme compensation will appear here when DLI assigns you to a class.'),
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
