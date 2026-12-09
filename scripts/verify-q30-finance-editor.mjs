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
const policy=read('supabase/migrations/20261207110344_finance_role_privacy_and_current_rates.sql');

assert.ok(finance.includes('if(isStudent)return')&&finance.includes('if(isTutor)return <TutorPayrollPage/>'),
 'Student and tutor finance pages must remain role-specific');
assert.ok(enrollment.includes("from('dli_current_finance_rates')")&&enrollment.includes('student_monthly_ngn')&&
 enrollment.includes("rpc('dli_apply_paid_v2'"),
 'Student fees must come from approved current rates and the guarded application workflow');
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
assert.ok(policy.includes("'student'," )&&policy.includes('7000')&&policy.includes('5000')&&policy.includes('2000'),
 'Approved baseline finance terms must remain in the role-scoped policy');
assert.ok(!finance.includes('<PaidPlanSettings/>')&&
 !existsSync(new URL('../src/components/PaidPlanSettings.tsx',import.meta.url)),
 'Do not reintroduce the retired client-side historical price editor');
console.log('Q30 assigned student fees, role-specific tutor terms, approved baseline rates and retired price-editor safeguards verified.');
