#!/usr/bin/env node
// Q22 read-only feature reconciliation invariants. Does not call network or mutate users.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const user=read('src/pages/UserManagementPage.tsx');
const operational=read('src/pages/OperationalReportsPage.tsx');
const settings=read('src/pages/InstitutionalSettingsPage.tsx');
const finance=read('src/pages/FinancePage.tsx');
const enrollment=read('src/pages/PaidEnrollmentPage.tsx');
const payroll=read('src/pages/TutorPayrollPage.tsx');
const comm=read('src/pages/CommunicationDraftsPage.tsx');
const templates=read('src/pages/CommunicationTemplatesPage.tsx');
const academic=read('src/pages/AcademicSetupPage.tsx');
const shell=read('src/components/AppShell.tsx');
const alerts=read('src/components/WorkspaceNotificationBell.tsx');
const app=read('src/App.tsx');
const chat=read('src/pages/DirectMessagesPage.tsx');
const hub=read('src/pages/LearningHubPage.tsx');
const headers=read('public/_headers');
const sql=read('supabase/migrations/20261113222000_stage_q15_reversible_registry_lifecycle.sql');
for(const item of ['View full profile','<UserActionDialog','archived_at','restore_revoked','registryFailureMessage'])
 assert.ok(user.includes(item),'User registry reconciliation missing '+item);
assert.ok(operational.includes('createAggregateCsv'),'Role-scoped CSV missing');
assert.ok(!settings.includes("from('dli_notices')")&&!shell.includes('DliNoticeCenter'),
 'Announcements and reminders are handled externally, not surfaced by the app');
assert.ok(app.includes('to="/communications?tab=messages"')&&app.includes('to="/timetable?tab=meet"'),
 'Keep private messages and external Google Meet destinations');
assert.ok(alerts.includes("from('dli_enrollment_requests')")&&alerts.includes("from('dli_tutor_payout_proofs')"),
 'Operational payment and tutor alerts remain available');
assert.ok(!settings.includes("from('communication_feature_flags')"),'Legacy flag cannot represent active notices');
assert.ok(finance.includes('if(isTutor)return <TutorPayrollPage/>')&&finance.includes('Proposals cannot collect funds')
 &&enrollment.includes("rpc('dli_apply_paid_v2'")&&enrollment.includes('submit payment evidence')
 &&payroll.includes('Record an actual manual transfer')&&payroll.includes('Confirm transfer received'),
 'Student applications, manual tutor transfers and transaction warnings must stay available');
assert.ok(comm.includes('manual preparation'),'Manual communication drafts unavailable');
assert.ok(templates.includes('manual sharing'),'Reviewed template handoff unavailable');
assert.ok(academic.includes('Catalogue subjects'),'Catalogue must not impersonate active course entitlement');
assert.ok(app.includes('<Route path="/assignments" element={<Navigate to="/study" replace/>}/>'),
 'Retired assignment routes must land on the external Drive resources workspace');
assert.ok(shell.includes('OfficialDliLogo')&&shell.includes('ProfileAvatar'),'Production brand and avatar lost');
assert.ok(chat.includes('<ChatPrivateMedia')&&chat.includes('STAFF_CONTACT_ROLES'),
 'Do not regress production private media or staff contact rules');
assert.ok(headers.includes('microphone=(self), camera=(self)'),'Recording permissions regressed');
assert.ok(!hub.toLowerCase().includes('skill-tree'),'Rejected skill-tree prototype reintroduced');
assert.ok(hub.includes("from('dli_class_drive_folders')")&&hub.includes('Open Google Drive folder'),
 'Class subject cards must route users to their authorised Google Drive folders');
assert.doesNotMatch(hub,/dli_assignments|assignment_submissions|gradebook|lesson_files/i,
 'Deprecated upload, submission and gradebook modules must stay out of the resource workspace');
assert.ok(sql.includes('admin_manage_dli_user_lifecycle')&&sql.includes('to service_role'),
 'Safe service-only archive/restore database workflow missing');
console.log('Q22: consolidated role workflows, local exports, nonmisleading labels, production profiles and private messaging preserved.');
