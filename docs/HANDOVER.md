# DLI-ONLINE handover

Updated 2026-12-07 (Africa/Lagos).

## Start here

1. Read [deployment and recovery status](DEPLOYMENT_STATUS.md), [testing report](TESTING_REPORT.md), [project context](PROJECT_CONTEXT.md), [recovery report](PROJECT_RECOVERY_REPORT.md), and [outstanding tasks](OUTSTANDING_TASKS.md).
2. The Q82 redesign is live from PR #130. The Q91/Q92 access fixes were merged in PR #134 (`cd110cf044decd90ce2bf85f75e59227659dc27f`), and production records Q91 (`20261207091416`) and Q92 (`20261207091435`).
3. The Q91/Q92 runtime build was deployed as `4c681663-5b7d-49b4-b7cc-94c3639b4a11`. The docs-only PR #135 was deployed as `59bc90b6-488d-4baf-841d-bac330955674`; `/academics` returned HTTP 200 after that build. PR #134 passed GitHub validation and did not change runtime UI components.
4. Production verification found the narrow Q91/Q92 privileges and Admin-only link guard in place, with no class or enrolment data created. See deployment status and testing report for recovery evidence, security warnings, and acceptance limits.

## Current acceptance state

The QA RLS matrix covered Owner, Admin, Assistant Admin, assigned/unassigned Tutor, paid/free/unrelated-paid Student and revoked Student across class links and learning content. It verified mismatch rejection, paid roster reconciliation, idempotence and archive revocation. All synthetic QA records were rolled back.

This is database-level role simulation, not live browser/GoTrue sessions. Issue #36 remains open for broader authenticated browser acceptance, concurrent changes/orphan cleanup, and real owner-managed teaching workflows. The production backup restore is verified for database data and private Storage, but not Dashboard Auth settings.

## Production security notes

Production is at Q92 with no new production class or enrolment records from this continuation. The Supabase advisor has no critical findings; leaked password protection and the scoped push-subscription SECURITY DEFINER RPC remain warnings. See the testing report for current details.
