#!/usr/bin/env node
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const q94=read('supabase/migrations/20261209021735_q94_admin_student_profile_editor.sql');
const q95=read('supabase/migrations/20261209021801_q95_assigned_student_fee_actions.sql');
const app=read('src/App.tsx');
const permissions=read('src/auth/permissions.ts');
const shell=read('src/components/AppShell.tsx');
const bell=read('src/components/WorkspaceNotificationBell.tsx');
const privateClasses=read('src/pages/PrivateClassesPage.tsx');
const payroll=read('src/pages/TutorPayrollPage.tsx');
const enrolment=read('src/pages/PaidEnrollmentPage.tsx');
const userManagement=read('src/pages/UserManagementPage.tsx');
const userFunction=read('supabase/functions/admin-manage-users/index.ts');
const academic=read('src/pages/AcademicSetupPage.tsx');
const editorial=read('src/editorial-platform.css');
const enrolmentCss=read('src/pages/PaidEnrollmentPage.css');
const studentRead=(q95.match(/create policy fee_read[\s\S]*?\n\);/)??[])[0]??'';
const receiptRead=(q95.match(/create policy receipt_read[\s\S]*?\n\);/)??[])[0]??'';
const renewalRead=(q95.match(/create policy dli_tuition_read[\s\S]*?\n\);/)??[])[0]??'';

assert.match(q94,/actor_role is null[\s\S]*actor_role not in \('owner'::public\.dli_role, 'admin'::public\.dli_role\)/,
  'student-profile RPC rejects missing and non-admin roles');
assert.match(q94,/set search_path = ''/);
assert.match(q94,/revoke all on function public\.dli_admin_update_student_profile/);
assert.match(q94,/grant execute on function public\.dli_admin_update_student_profile[\s\S]*to authenticated/);
for(const [name,policy] of [['student fee',studentRead],['payment receipt',receiptRead],['tuition renewal',renewalRead]]){
  assert.ok(policy,`${name} has an explicit read policy`);
  assert.match(policy,/owner/);assert.match(policy,/admin/);assert.match(policy,/student/);
  assert.doesNotMatch(policy,/assistant_admin|tutor/,
    `${name} reads exclude Assistant Admin and Tutor roles`);
  assert.match(policy,/auth\.uid\(\)/,`${name} student access is owner-scoped`);
}
assert.equal((q95.match(/coalesce\(private\.current_role\(\) not in/g)??[]).length,3,
  'new fee trigger and both RPCs fail closed when role resolution is null');
assert.match(q95,/set search_path = ''/);
assert.match(q95,/payment_status <> 'assigned'[\s\S]*private_payment_receipts[\s\S]*dli_tuition_renewals/,
  'fee edits/deletes preserve submitted and renewal-linked finance history');
assert.match(privateClasses,/const canManageFinance=account\?\.role==='owner'\|\|account\?\.role==='admin'/);
assert.match(privateClasses,/\(canManageFinance\|\|isStudent\)\?supabase\.from\('private_student_fees'\)/,
  'only finance admins and a Student issue direct fee reads');
assert.match(privateClasses,/dli_admin_update_assigned_student_fee/);
assert.match(privateClasses,/permanentlyDeleteAdminRecord\('private_student_fee'/);
assert.match(payroll,/rpc\('dli_my_program_tutor_compensation'\)/);
assert.match(payroll,/isTutor\?<section className="panel">[\s\S]*?Compensation for my programme assignments/,
  'Tutor view displays assigned-program compensation only');
assert.match(payroll,/payout_month[\s\S]*dli_set_verified_tutor_classes/,
  'Payroll filters by programme payout month and calculates from verified classes');
assert.match(app,/content:admin\?<UserManagementPage studentsOnly\/>/);
assert.match(userManagement,/role_filter:'student'/);
assert.match(userFunction,/roleFilter === 'student' && !\['owner', 'admin'\]\.includes\(caller\.role\)/);
assert.match(academic,/canManageCatalogue&&<button[\s\S]*?beginCatalogueEdit\('subjects'/);
assert.match(permissions,/export const DLI_ROLES = \[[\s\S]*?'student'/);
assert.doesNotMatch(permissions,/free_student|paid_student/);
assert.match(shell,/<header className="redesign-topbar">[\s\S]*?<WorkspaceNotificationBell[\s\S]*?<\/header>/,
  'Notifications live in the compact header');
assert.match(bell,/redesign-notification-pill/);
assert.match(editorial,/html,body,#root\s*\{[^}]*overflow-x:hidden/s);
assert.match(editorial,/@media\(max-width:767px\)[\s\S]*\.redesign-topbar/);
assert.match(enrolmentCss,/\.paid-upgrade[\s\S]*min-width:0;max-width:100%/);
assert.doesNotMatch(enrolment,/name:'DLI receipt '\+proof\.id|dli-enrolment-receipt-'\+proof\.id/,
  'student payment receipt display/download names do not expose raw database IDs');
assert.match(enrolment,/name:'DLI payment receipt'/);

process.stdout.write('Q96 finance role, CRUD, header, student metadata and mobile source checks passed.\n');
