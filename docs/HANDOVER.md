# DLI-ONLINE handover

Updated 2026-12-07 (Africa/Lagos).

## Start here

1. Read [deployment and recovery status](DEPLOYMENT_STATUS.md), [testing report](TESTING_REPORT.md), [project context](PROJECT_CONTEXT.md), [recovery report](PROJECT_RECOVERY_REPORT.md), and [outstanding tasks](OUTSTANDING_TASKS.md).
2. The Q82 redesign is already live from PR #130. Production Supabase is at Q90. The latest Cloudflare Pages build failed because Q90 was missing from the K6 migration hash manifest; the last successful deployment is documented in deployment status.
3. The current isolated candidate branch is `codex/fix-q90-migration-integrity-manifest`. It adds source integrity entries for Q90-Q92. Q91/Q92 are applied to QA and passed rollback-only database acceptance; production remains unchanged.
4. The production-configured local build and static guards pass. Next operational step is PR checks, then apply the reviewed Q91/Q92 grants to production and merge only when the checks pass.

## Current acceptance state

The QA RLS matrix covered Owner, Admin, Assistant Admin, assigned/unassigned Tutor, paid/free/unrelated-paid Student and revoked Student across class links and learning content. It verified mismatch rejection, paid roster reconciliation, idempotence and archive revocation. All synthetic QA records were rolled back.

This is database-level role simulation, not live browser/GoTrue sessions. Issue #36 remains open for broader authenticated browser acceptance, concurrent changes/orphan cleanup, and real owner-managed teaching workflows. The production backup restore is verified for database data and private Storage, but not Dashboard Auth settings.

## Production security notes

Production is at Q90 with no new production records from this continuation. The Supabase advisor has no critical findings; leaked password protection and the scoped push-subscription SECURITY DEFINER RPC remain warnings. See the testing report for current details.