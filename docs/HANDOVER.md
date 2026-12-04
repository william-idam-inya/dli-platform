# DLI-ONLINE handover

Updated 2026-12-04 (Africa/Lagos).

## Start here

1. Read [project context](PROJECT_CONTEXT.md), [recovery report](PROJECT_RECOVERY_REPORT.md), [requirements](MASTER_REQUIREMENTS.md), and [outstanding tasks](OUTSTANDING_TASKS.md).
2. Continue on branch `codex/q82-class-course-outlines` at the current PR #130 head; application code is unchanged since `2b96356788a6b087c05e7f2d573ab767ce3052b4`. The recovery register is committed on the same branch.
3. Read `docs/q75-dli-online-comprehensive-tutorial-20261126.md` for current pricing/timetable/tutor-compensation directives; read Q23/Q24 for manual payment and tutor payout rules.
4. Do not merge, deploy, apply Q83 to production, change production Auth/Edge Functions, or open paid enrolment until [the recovery gate](DEPLOYMENT_STATUS.md) is cleared.

## Current state

- PR #130 remains open; source validation and QA preview checks passed on 2026-12-04. The unauthenticated preview shows the sign-in page. The production site remains on `3516fbd`.
- Q83 external-meeting distribution and call retirement are source staged, not deployed.
- The 13-object private R2 backup copy is present, but complete schema/Auth/migration-history and verified isolated restoration remain outstanding.
- Q74 consolidation PR #122 is open with merge conflicts against Q82. Q82 still has CSS override layers and native browser dialogs; integrate selectively and test in authenticated staging.
- Supabase issue #31 (attachment-deletion RLS correlation), #36 (class/offering membership), and #44 (development Auth redirect) remain open; #28 remains the overall release gate.
- Production operational tables show little/no seeded teaching activity; do not describe the application as a fully operating live school based on source checks or the public page render.

## Change record for this continuation

- Requested: recover project state, keep working without waiting for a reply, use available laptop access, write permanent context and continue safe implementation.
- Implemented here: fast-forwarded the Q82 local worktree to the exact PR head; added this project register and recovery report; recorded verified statuses and blocked work.
- Files changed: the README continuity link, ten register files and `docs/PROJECT_RECOVERY_REPORT.md`.
- Commits: see Git history for this documentation update on the PR #130 continuation branch.
- Tests: see [testing report](TESTING_REPORT.md); local exact-head test results will be recorded before commit.
- Deployment: none. Production DB, Auth, Edge Functions, Pages and payment state were not changed.

## Next action

Complete and independently verify the full backup/restore package, then resume the P0 tasks in [outstanding work](OUTSTANDING_TASKS.md). Keep evidence in this repository so the next handover does not depend on chat history.
