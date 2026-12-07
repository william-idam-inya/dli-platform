# DLI-ONLINE testing and release report

Updated: 2026-12-07 (Africa/Lagos). Q82 production release: PR #130, merge commit `f9912426037df179b9535325f65684449988f902`. Q91/Q92 access release: PR #134, merge commit `cd110cf044decd90ce2bf85f75e59227659dc27f`.

## Current release candidate checks

| Check | Result | Evidence and limit |
|---|---|---|
| Q90/Q91/Q92 migration integrity | Passed locally | Manifest covers 143 migration files; `check:migration-integrity-tests`, `check:migration-integrity`, and `prebuild` passed. |
| Production-configured frontend build | Passed locally | K4 accepted the production Supabase project/origin; TypeScript, Vite, and K3 bundle inspection passed. |
| Q91 Admin class link | Passed in QA | Rollback-only authenticated-role transaction linked a paid teaching class to its exact approved offering. |
| Q91 Assistant Admin negatives | Passed in QA | Both direct `offering_id` update and the Q10 RPC were denied. Table-wide UPDATE remains false; only the column grant is present. |
| Q10 mismatch and Q10A roster reconciliation | Passed in QA | Programme/subject mismatch was rejected. Q92 column grants enabled paid roster repair (one reactivation and one stale-enrolment revocation) and a second run was idempotent. No table-wide enrolment DML grant was added. |
| Role-scoped learning access | Passed in QA SQL simulation | Admin, Owner, Assistant Admin, assigned Tutor, and enrolled Paid Student saw permitted content; unassigned Tutor, Free Student, unrelated Paid Student, and revoked Student were denied. Lesson, internal quiz, external quiz, and class archive behavior were checked. This does not test GoTrue/browser sessions. |
| Fixture rollback | Passed in QA | Synthetic auth users, classes, offerings, lessons, quizzes and enrolments are absent after rollback. QA row counts returned to their starting values. |
| Production database migration/access verification | Passed | Q91 recorded at `20261207091416`; Q92 at `20261207091435`. Column-scoped grants and Admin-only link guard are present; table-wide write grants remain false. Academic production data was not changed. |
| GitHub validation | Passed | PR #134 merged at `cd110cf044decd90ce2bf85f75e59227659dc27f`; required workflow `47787638124` completed successfully. |
| Cloudflare Pages runtime release | Passed | Deployment `4c681663-5b7d-49b4-b7cc-94c3639b4a11` completed from the PR #134 merge commit. |
| Closeout docs deployment and route smoke check | Passed | Docs-only PR #135 commit `20ce3f6f4edb773f0a900d384d7152373ebc7a9b` deployed as `59bc90b6-488d-4baf-841d-bac330955674`; all stages passed and `/academics` returned HTTP 200. |

## Prior release and recovery evidence

The Q82 UI redesign was released in PR #130 and visually checked in the authenticated desktop Admin workspace. The source guards cover the shared sidebar/header/ticker, role themes, Drive routing, announcements, external Meet links, retired LMS UI and responsive navigation. PR #134 contains no runtime UI changes, so it did not introduce new visible UI elements.

A disposable local Supabase restore matched all 135 SQL-table counts to the R2 backup; 10 private Storage objects were verified by size and MD5. Production/backup counts matched in 131 of 135 tables, with expected differences limited to ephemeral Auth sessions/tokens and the push outbox. Dashboard Auth settings were not part of the backup.

## Security findings

The production Supabase advisor reported no critical findings. Two warnings remain: leaked password protection is disabled, and authenticated users can execute the user-scoped `dli_register_push_subscription` SECURITY DEFINER RPC. The RPC binds records to `auth.uid()` and validates subscription data.

## Remaining limits

- QA acceptance above uses database role simulation with rollback-only synthetic identities, not separate live browser/GoTrue sessions.
- Issue #36 remains open for broader live role acceptance, concurrent changes/orphan cleanup, and real owner-managed teaching operations.
- Broader live browser/GoTrue role acceptance, concurrent-change/orphan cleanup, and owner-managed teaching workflows remain open under Issue #36. This report does not claim those checks passed.
