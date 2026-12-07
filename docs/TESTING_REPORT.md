# DLI-ONLINE testing and release report

Updated: 2026-12-07 (Africa/Lagos). Existing Q82 production release: PR #130, merge commit `f9912426037df179b9535325f65684449988f902`.

## Current release candidate checks

| Check | Result | Evidence and limit |
|---|---|---|
| Q90/Q91/Q92 migration integrity | Passed locally | Manifest covers 143 migration files; `check:migration-integrity-tests`, `check:migration-integrity`, and `prebuild` passed. |
| Production-configured frontend build | Passed locally | K4 accepted the production Supabase project/origin; TypeScript, Vite, and K3 bundle inspection passed. No production deployment occurred in this build. |
| Q91 Admin class link | Passed in QA | Rollback-only authenticated-role transaction linked a paid teaching class to its exact approved offering. |
| Q91 Assistant Admin negatives | Passed in QA | Both direct `offering_id` update and the Q10 RPC were denied. Table-wide UPDATE remains false; only the column grant is present. |
| Q10 mismatch and Q10A roster reconciliation | Passed in QA | Programme/subject mismatch was rejected. Q92 column grants enabled paid roster repair (one reactivation and one stale-enrolment revocation) and a second run was idempotent. No table-wide enrolment DML grant was added. |
| Role-scoped learning access | Passed in QA SQL simulation | Admin, Owner, Assistant Admin, assigned Tutor, and enrolled Paid Student saw permitted content; unassigned Tutor, Free Student, unrelated Paid Student, and revoked Student were denied. Lesson, internal quiz, external quiz, and class archive behavior were checked. This does not test GoTrue/browser sessions. |
| Fixture rollback | Passed in QA | Synthetic auth users, classes, offerings, lessons, quizzes and enrolments are absent after rollback. QA row counts returned to their starting values. |
| Production database untouched | Passed | Production remains at Q90; Q91/Q92 have not been applied and no production records changed. |
| GitHub PR checks / Cloudflare deployment | Pending | Latest main Pages deployment failed the K6 gate because Q90 was missing from the integrity manifest. The local candidate now covers Q90-Q92. |

## Prior release and recovery evidence

The Q82 UI redesign was previously released and visually checked in the authenticated desktop Admin workspace. The source guards cover the shared sidebar/header/ticker, role themes, Drive routing, announcements, external Meet links, retired LMS UI and responsive navigation. The current Q91/Q92 candidate contains no runtime UI changes.

A disposable local Supabase restore matched all 135 SQL-table counts to the R2 backup; 10 private Storage objects were verified by size and MD5. Production/backup counts matched in 131 of 135 tables, with expected differences limited to ephemeral Auth sessions/tokens and the push outbox. Dashboard Auth settings were not part of the backup.

## Security findings

The production Supabase advisor reported no critical findings. Two warnings remain: leaked password protection is disabled, and authenticated users can execute the user-scoped `dli_register_push_subscription` SECURITY DEFINER RPC. The RPC binds records to `auth.uid()` and validates subscription data.

## Remaining limits

- QA acceptance above uses database role simulation with rollback-only synthetic identities, not separate live browser/GoTrue sessions.
- Issue #36 remains open for broader live role acceptance, concurrent changes/orphan cleanup, and real owner-managed teaching operations.
- Production Q91/Q92 migrations and the refreshed Pages deployment are pending GitHub checks and release publication.