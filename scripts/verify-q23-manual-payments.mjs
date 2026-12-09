#!/usr/bin/env node
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const paid=read('src/pages/PaidEnrollmentPage.tsx');
const bank=read('src/components/InstitutionalBankDetails.tsx');
const settings=read('src/pages/InstitutionalSettingsPage.tsx');
const bell=read('src/components/WorkspaceNotificationBell.tsx');
const migration=read('supabase/migrations/20261114094000_stage_q23_bank_verified_manual_enrolment.sql');
for(const marker of [
  "const managerRoles=['owner','admin']",
  "supabase.from('dli_operational_controls')",
  "current.status==='rejected'",
  "status==='submitted'",
  "dli-enrolment-proofs",
  "previewReceipt",
  "View receipt",
  "dli_review_paid",
  "p_credit_date",
  "p_bank_reference",
  "DLI will verify your transfer before approving the programme",
]) assert.ok(paid.includes(marker),'Payment flow missing '+marker);
assert.ok(bank.includes("supabase.from('private_bank_details').update(values)")&&
 bank.includes("supabase.from('private_bank_details').insert(values)")&&
 bank.includes('Publish these bank details as DLI payment instructions'));
assert.ok(paid.includes("await supabase.rpc('dli_apply_paid_v2'"),'Payment applications still use versioned role guard');
assert.ok(!paid.includes("from('dli_student_entitlements').upsert("),'Client must not grant paid entitlement itself');
assert.ok(settings.includes('Manage institutional bank details'));
assert.match(bell,/from\('dli_enrollment_requests'\)[\s\S]*?\.eq\('status', 'submitted'\)/);
assert.ok(bell.includes("student payment")&&bell.includes('to="/finance?tab=plans"'));
assert.match(bell,/canReviewPayments = financeStaff/);
for(const marker of [
  'dli_require_bank_for_new_enrolment',
  'dli_require_bank_before_admission_open',
  "b.is_active",
  "b.account_number ~ '^[0-9]{10}$'",
  "'object.get_authenticated'",
  "'object.get_authenticated_info'",
  "bucket_id='dli-enrolment-proofs'",
  "p.student_id=auth.uid()",
  "private.current_role() IN ('owner'::public.dli_role,'admin'::public.dli_role)",
]) assert.ok(migration.includes(marker),'Database guard missing '+marker);
assert.doesNotMatch(migration,/UPDATE\s+public\.dli_student_entitlements/i,'No paid access auto grant in Q23');
assert.doesNotMatch(migration,/TO\s+anon/i,'No anonymous receipt downloads');
assert.doesNotMatch(migration,/set\s+is_enabled\s*=\s*true/i,'No automatic admissions opening');
assert.doesNotMatch(migration,/DROP\s+TABLE/i,'No destructive table changes');
console.log('Q23 admin bank, student reupload, private proof reviews and notifications verified.');
