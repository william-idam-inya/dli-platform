# DLI-ONLINE handover

Updated 2026-12-06 (Africa/Lagos).

## Start here

1. Read [project context](PROJECT_CONTEXT.md), [recovery report](PROJECT_RECOVERY_REPORT.md), [requirements](MASTER_REQUIREMENTS.md), and [outstanding tasks](OUTSTANDING_TASKS.md).
2. Continue on branch `codex/q82-class-course-outlines`; application/migration commit `1602bed` is the current source in PR #130. Q85 adds the editorial shell, Drive resources, role broadcasts and in-app Meet reminder workflow; the continuation removes the retired Q36 theme, corrects single-header titles on nested routes, removes conflicting announcement-ticker visibility rules and adds Q86 to disable legacy RealtimeKit RPC execution.
3. Read `docs/q75-dli-online-comprehensive-tutorial-20261126.md` for current pricing/timetable/tutor-compensation directives; read Q23/Q24 for manual payment and tutor payout rules.
4. Do not merge/deploy to production, apply Q83–Q86 there, change production Auth/Edge Functions, or open paid enrolment until [the recovery gate](DEPLOYMENT_STATUS.md) is cleared.

## Current state

- PR #130 remains the active continuation. Q83–Q86 are applied only to development/QA (`pbepbcdkrdqnepvcwtyw`); production remains unchanged on its approved release.
- The Q85 shell has one role-filtered sidebar, compact page-title/profile/notification header, urgent broadcast ticker and near-session Google Meet banner. The six canvas themes are Free Student, Paid Student, Tutor, Admin, Assistant Admin and DLI Founder.
- The active learning workspace routes each subject to its authorized Drive folder. Built-in lesson-file/course-outline upload, assignment submission and gradebook components were removed from source; their database records were preserved.
- Broadcasts use the audited in-app announcement table and independent Founder publication. Direct-message safeguards remain. Meet reminders are local UI only; invitations and outbound reminders remain owner-managed through WhatsApp.
- The latest GitHub validation run `47592691529` passed and Cloudflare deployed QA preview `https://96034c22.dli-platform-qa.pages.dev`. The branded sign-in screen rendered previously on desktop and at 390 × 844 with no horizontal overflow. Authenticated role views remain unreviewed because QA role identities are unavailable; production is not deployed.
- The 13-object private R2 backup copy is present, but complete schema/Auth/migration-history and verified isolated restoration remain outstanding.
- Q74 consolidation PR #122 remains a separate integration task. Q85 adds the shared design tokens; this continuation removed the obsolete global focus/panel navigation and duplicate shell CSS layers. Q82's shared accessible confirmation/prompt dialogs remain in place.
- Supabase issue #31 (attachment-deletion RLS correlation), #36 (class/offering membership), and #44 (development Auth redirect) remain open; #28 remains the overall release gate.
- Production operational tables show little/no seeded teaching activity; do not describe the application as a fully operating live school based on source checks or the public page render.

## Change record for this continuation

- Requested: recover project state, keep working without waiting for a reply, use available laptop access, write permanent context and continue safe implementation.
- Implemented for the Q85/Q86 continuation: one editorial app shell, role-specific canvas tokens, persistent urgent announcements, class-scoped Google Drive routing, broadcast channels, and a near-session Meet banner; removed deprecated lesson upload, assignment and gradebook UI while retaining underlying records. Q86 revoked browser/API execution on the retained legacy RealtimeKit access functions in QA.
- This continuation removes the duplicate global focus overlay and its CSS, so the canonical sidebar and compact topbar remain while each authorized workspace renders in normal document flow. Inline-flow and retired-call source guards were updated and pass.
- Database: applied Q83–Q86 to the development project only. Q83 handles dev/production-specific conferencing table names; Q85 aligns Drive-folder reads to free-demo and paid-student class visibility; Q86 disables the retained RealtimeKit access RPCs.
- Verification: latest GitHub validation run `47592691529` and QA Pages deployment succeeded for application/migration commit `1602bed`; read-only Supabase checks confirmed Q86 is recorded and its API roles lack execute privilege. The public sign-in surface was visually reviewed. See [testing report](TESTING_REPORT.md) for the authenticated role-acceptance limitation.
- Deployment: QA only. No production migration or Pages release was performed.

## Next action

Complete and independently verify the full backup/restore package, then resume the P0 tasks in [outstanding work](OUTSTANDING_TASKS.md). Keep evidence in this repository so the next handover does not depend on chat history.
