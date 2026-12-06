# DLI-ONLINE database and migration status

## Environments

| Environment | Project reference | Health | Applied migrations | Latest relevant migration |
|---|---|---|---:|---|
| Development | `pbepbcdkrdqnepvcwtyw` | `ACTIVE_HEALTHY` | 138 | Q86 retire legacy RealtimeKit access (`20261206011824_q86_retire_legacy_realtimekit_rpc`) |
| Production | `thoinmwqxmqxrnywjuxq` | `ACTIVE_HEALTHY` | 133 | Q82 class/course-outline files (`20261126140741_stage_q82_class_course_outline_files`); production also has Q81 dispatch API key |

Timestamp differences are environment-specific; compare migration identities and actual schemas. Q83–Q86 exist on PR #130 and are applied only to development/QA; production remains through Q82. The repository has 137 SQL migration source files, including Q86. Development and production migration inventories differ; verify names and schemas rather than relying on counts alone.

## Table and policy evidence

- Public tables observed: development 99, production 97; listed public tables had RLS enabled.
- Production sampled operational counts (aggregate only): 4 profiles and 4 authorized users; 2 cohorts; 1 course offering; 0 teaching classes, class members, tutor assignments, student entitlements, enrollment requests, tuition renewals, tutor pay terms, external meetings/attendees, quizzes/submissions, attendance, assignments/submissions or lesson resources. Historical `dli_call_history` had 7 rows and `dli_conference_rooms` had 1 row. This snapshot shows code and schema do not imply a populated teaching operation.
- Development and production schemas differ in legitimate environment-specific tables, including payout-proof and payment integrations. A dev aggregate query that included a production-only payout-proof table failed as expected; it is not recorded as an app failure.

## Key model areas

- **Identity and access:** profiles, authorized users, role records and entitlement checks.
- **Academic:** cohorts/programs, `course_offerings`, `student_enrolments`, `teaching_classes`, `teaching_class_members`, and `tutor_assignments`. The class-to-offering relationship remains a release blocker in issue #36.
- **Learning:** lessons/resources, assignments/submissions, quizzes/submissions, attendance and course-outline files.
- **Payments:** paid applications/entitlements, manual renewal/evidence/review, tutor pay terms and production payout-proof records. Admission is closed by default; no automation should be introduced.
- **Search:** `platform_media_index` security-invoker view and Q64 pagination RPCs. Sensitive finance and identity-proof sources are intentionally omitted.
- **Meetings/notifications:** external meeting records and attendee access; reminder/outbox/dispatch records and legacy call tables are retained historically. Q83 changes meeting access/delivery, and Q86 revokes API execution on retained legacy RealtimeKit access functions in development/QA. Neither migration is applied to production.
- **Messaging/storage:** private message files and storage objects; issue #31 describes a correlated-reference defect in the delete policy, with a defensive trigger/FK present.

## Migration safety

1. Inspect live table definitions and migration names before proposing DDL.
2. Never edit an already-applied migration; create a new version after isolated validation.
3. Preserve RLS and immutable audit history. No blind data backfill between class and offering models.
4. Run `npm run check:migration-integrity` and its self-test before staging.
5. Apply database changes to development first; compare drift and test an isolated restore before production.

Authoritative migration files: `supabase/migrations/`; immutable hash list: `scripts/migration-integrity-manifest.json`; database policy issue: [#31](https://github.com/william-idam-inya/dli-platform/issues/31).
