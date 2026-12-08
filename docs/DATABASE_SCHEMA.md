# DLI-ONLINE database and migration status

Updated: 2026-12-07 (Africa/Lagos).

## Environments

| Environment | Project reference | Health | Applied migrations | Latest relevant migration |
|---|---|---|---:|---|
| Development / QA | `pbepbcdkrdqnepvcwtyw` | `ACTIVE_HEALTHY` | 143 | Q92 reconcile paid-roster column privileges (`20261207090105`) |
| Production | `thoinmwqxmqxrnywjuxq` | `ACTIVE_HEALTHY` | 146 | Student-only access (`20261208071534`) |

Migration ledgers are environment-specific: QA has Q91/Q92 acceptance patches and does not have Q90; production has Q90, Q91, Q92, the finance and tutor compensation migrations, and the student-only access migration. Production recorded Q91 at `20261207091416` and Q92 at `20261207091435`. The repository contains 147 migration source files, and the integrity manifest covers all 147 reviewed Git blobs. Q93 permanent-delete controls are source-only and have not been applied to QA or production. Do not infer schema equivalence from counts alone.

## Programme tutor compensation

- `dli_program_tutor_compensation` stores the Owner/Admin-approved per-class rate and monthly data allowance for each programme. No terms were populated by the schema migration.
- Direct table reads are limited to Owner/Admin. Tutors use `dli_my_program_tutor_compensation()`, which returns only programme terms for their own non-archived primary or active co-tutor class assignments, including draft assignments so the terms appear immediately after assignment.
- The tutor endpoint returns no student fee, student identity, or other tutor data. It reports configured terms only; it does not count taught classes, calculate amounts owed, create transfer records, or initiate payments.

## Academic model and access

- Academic records remain split between `teaching_classes`/`teaching_class_members` and `course_offerings`/`student_enrolments`/`tutor_assignments`; Q10 provides the explicit one-to-one link. Q10A reconciles an already-approved paid roster without creating entitlements or accounts.
- Q91 grants authenticated UPDATE on only `teaching_classes.offering_id`; a trigger permits initial linking only when the authoritative role is Admin. Existing row-level policies remain enabled, and Assistant Admin class edits remain available.
- Q92 grants only the `student_enrolments` INSERT and UPDATE columns used by the Q10A Admin RPC. It does not grant table-wide DML. Existing RLS policies continue to restrict row writes.
- Q91 and Q92 are applied to QA and production. QA tests confirmed Admin link success, Assistant Admin direct/RPC denial, programme/subject mismatch denial, paid roster repair and idempotence, and role-scoped lesson/quiz visibility. Test identities and records were transactionally rolled back. Production received only these additive grants and trigger; no class, enrolment, or test records were created.
- The database role matrix is not a live browser/GoTrue session test. Issue #36 remains open for the broader live academic acceptance and owner-managed workflow checks.

## Current data snapshot

Production has one active course offering and zero teaching classes, class members, student enrolments, or tutor assignments. QA has zero cohorts, course offerings, teaching classes, enrolments, and tutor assignments. No production or QA test records from the rollback acceptance remain.

## Student access model

- The application has one `student` role. An active, verified Student may complete profile setup and submit a plan/payment request before workspace approval; a row in `dli_student_entitlements` is the single workspace access grant.
- Migration `20261208071534_student_only_paid_access.sql` removes the `tier` column, retires Free Demo/Scholars Club access, and closes the original unscoped application RPC. It is applied to production only.
- Historical Student identities, applications, receipts, class records and audits are retained. The old Free/Paid labels describe legacy data and reports only.

## Recovery and limits

See [deployment and recovery status](DEPLOYMENT_STATUS.md) and [testing report](TESTING_REPORT.md) for the isolated database/Storage restore evidence, expected ephemeral row-count differences, Supabase Auth-settings backup gap, and current security warnings.
