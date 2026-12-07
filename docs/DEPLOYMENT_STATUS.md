# DLI-ONLINE deployment and recovery status

Last checked: 2026-12-07 (Africa/Lagos).

## Production release

- Cloudflare Pages project: `dli-platform-prod`; production branch: `main`; URL: https://dli-platform-prod.pages.dev.
- The Q82 application redesign was merged in PR #130. Supabase production has since advanced through Q90.
- The newest production Pages build, deployment `0e248318-6bb7-4e9b-a1fa-72a958889f62` from main commit `8b63a792ad4e8dc3675ee5e754a502ac4eb68a01`, failed its K6 prebuild integrity gate because Q90 was not in the source hash manifest. The latest successful artifact returned by Cloudflare was deployment `bc64742f-a9b7-4734-a4cb-a2ca2690bc39` from commit `347a113c5d552b28aeb9cab84aefea4274761824`.
- Recent main commits after that successful artifact changed migrations and handover documents, not runtime UI components. The UI redesign is therefore already in the prior successful artifact; no new UI change is part of Q91/Q92.
- The isolated release branch `codex/fix-q90-migration-integrity-manifest` includes the Q90/Q91/Q92 integrity hashes and narrow Q91/Q92 database fixes. Production-configured local build and static release guards pass. GitHub PR checks and production deployment are pending.

## Database status

- Production Supabase `thoinmwqxmqxrnywjuxq` is healthy at 141 migration records through Q90. Production has 1 active course offering and zero teaching classes, class members, student enrolments, or tutor assignments.
- QA Supabase `pbepbcdkrdqnepvcwtyw` is healthy at 143 records through Q92. Its inventory differs from production; Q90 is production-only and Q91/Q92 are QA acceptance changes.
- Q91 restores the narrow `offering_id` column UPDATE privilege and adds an Admin-only initial-link trigger. Q92 adds only the enrolment columns used by the Q10A roster-reconcile RPC; no table-wide INSERT/UPDATE privilege is granted.
- Both migrations passed rollback-only QA acceptance. Production has not received either migration and no production records changed in this continuation.

## Recovery evidence

- The private R2 backup at `production-backups/2026-12-01/` contains 13 objects totaling 2,511,338 bytes, including SQL exports and 10 private Storage objects.
- A disposable local Supabase 17 stack restored the database schema, rows, Auth identities and Storage metadata. All 135 SQL-table counts matched the backup in that isolated restore; the empty `auth.custom_oauth_providers` COPY block was omitted because the local Auth image had a different column set.
- All 10 private objects were verified by size and MD5 against R2 ETags (1,726,007 bytes total). Production counts matched the backup in 131 of 135 SQL tables; differences were expected ephemeral Auth sessions/tokens and the push outbox.
- Supabase Dashboard Auth configuration was not included in the backup or independently exported/restored. Generated SQL export/log artifacts remain in the Windows Temp workspace because automatic review rejected deleting that directory.

## Acceptance and security limits

- QA SQL RLS acceptance covered Admin, Owner, Assistant Admin, assigned/unassigned Tutor, paid/free/unrelated-paid Student, and a revoked account. It verified class linking, mismatch rejection, lesson/internal and external quiz visibility, archive revocation, Q10A roster reconciliation, and idempotence. All synthetic rows were rolled back.
- This was database role simulation, not a live browser/GoTrue session test. Issue #36 remains open for broader live role sessions, concurrent-change/orphan cleanup, and owner-managed class operations.
- Production advisor reports no critical findings and two warnings: leaked password protection is disabled; authenticated users can execute the user-scoped `dli_register_push_subscription` SECURITY DEFINER RPC. Its implementation binds writes to `auth.uid()` and validates the payload.

## Release gate

The Q90 migration-integrity manifest failure has a local, production-configured fix. Merge/deployment remains pending GitHub checks and the approved Q91/Q92 production migrations. No new production deployment is claimed in this status record.