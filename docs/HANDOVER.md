# DLI-ONLINE handover

Updated 2026-12-06 (Africa/Lagos).

## Start here

1. Read [project context](PROJECT_CONTEXT.md), [recovery report](PROJECT_RECOVERY_REPORT.md), [requirements](MASTER_REQUIREMENTS.md), and [outstanding tasks](OUTSTANDING_TASKS.md).
2. Continue on branch `codex/q82-class-course-outlines`; PR #130 continues the Q82–Q89 candidate. Q87 correlates the message attachment cleanup policy to the target file row. Q88 scopes academic access revocation to the archived class group in QA. Q89 enforces full-course timetable coverage in the protected save RPC. QA `send-call-push` version 10 now returns 200 for scheduled dispatch without configured Web Push credentials.
3. Read `docs/q75-dli-online-comprehensive-tutorial-20261126.md` for current pricing/timetable/tutor-compensation directives; read Q23/Q24 for manual payment and tutor payout rules.
4. Do not merge/deploy to production, apply Q83–Q89 there, change production Auth/Edge Functions, or open paid enrolment until [the recovery gate](DEPLOYMENT_STATUS.md) is cleared.

## Current state

- PR #130 remains the active continuation. Q83–Q89 are applied only to development/QA (`pbepbcdkrdqnepvcwtyw`); production remains unchanged on its approved release.
- The Q85 shell has one role-filtered sidebar, compact page-title/profile/notification header, urgent broadcast ticker and near-session Google Meet banner. The six canvas themes are Free Student, Paid Student, Tutor, Admin, Assistant Admin and DLI Founder.
- The active learning workspace routes each subject to its authorized Drive folder. Built-in lesson-file/course-outline upload, assignment submission and gradebook components were removed from source; their database records were preserved.
- Broadcasts use the audited in-app announcement table and independent Founder publication. Direct-message safeguards remain. Meet reminders are local UI only; invitations and outbound reminders remain owner-managed through WhatsApp.
- Existing GitHub validation run #1968 passed for implementation commit `c6c4584`, and Cloudflare delivered QA preview `https://fb921f50.dli-platform-qa.pages.dev`. The sign-in screen rendered on this preview; a previous mobile review measured 390px with no horizontal overflow. Authenticated role views remain unreviewed because QA role identities are unavailable; production is not deployed.
- The 13-object private R2 backup copy is present, but complete schema/Auth/migration-history and verified isolated restoration remain outstanding.
- Q74 consolidation PR #122 remains a separate integration task. Q85 adds the shared design tokens; this continuation removed the obsolete global focus/panel navigation and duplicate shell CSS layers. Q82's shared accessible confirmation/prompt dialogs remain in place.
- Supabase issue #31 remains open pending QA behavior cases/advisor review after Q87; #36 remains open for authenticated academic-flow and cross-role acceptance after Q88; #44 (development Auth redirect) also remains open. Issue #28 remains the overall release gate.
- Production operational tables show little/no seeded teaching activity; do not describe the application as a fully operating live school based on source checks or the public page render.

## Change record for this continuation

- Requested: recover project state, keep working without waiting for a reply, use available laptop access, write permanent context and continue safe implementation.
- Implemented for the Q85/Q89 continuation: one editorial app shell, role-specific canvas tokens, persistent urgent announcements, class-scoped Google Drive routing, broadcast channels, and a near-session Meet banner; removed deprecated lesson upload, assignment and gradebook UI while retaining underlying records. Q86 revoked browser/API execution on the retained legacy RealtimeKit access functions in QA. Q87 fixes the attachment cleanup policy in QA. Q88 scopes class archive cleanup to its linked course offerings in QA. Q89 enforces complete timetable coverage in the protected RPC in QA.
- This continuation removes the duplicate global focus overlay and its CSS, so the canonical sidebar and compact topbar remain while each authorized workspace renders in normal document flow. Inline-flow and retired-call source guards were updated and pass.
- Database: applied Q83–Q89 to the existing development/QA project only. Q83 handles dev/production-specific conferencing table names; Q85 aligns Drive-folder reads to free-demo and paid-student class visibility; Q86 disables the retained RealtimeKit access RPCs; Q87 correlates attachment cleanup with the outer file row; Q88 limits academic revocation to the affected class group; Q89 requires every active course to be scheduled once at the protected timetable-save boundary. No class or student rows were changed.
- Verification: hosted validation run #1968 and QA Pages deployment succeeded for frontend commit `c6c4584`; Q88 follow-up passed no-deploy run #1970. Read-only Supabase checks confirmed Q87 policy state, Q88 class-group archive scope and Q89 timetable guards; scheduled notification cron calls return HTTP 200 under Edge Function version 10. The public sign-in surface was visually reviewed. See [testing report](TESTING_REPORT.md) for the authenticated role-acceptance limitation.
- Deployment: QA preview only. Cloudflare confirms production Pages still serves `3516fbd`, and production Supabase remains at Q82. The production policy #31 remains uncorrected pending recovery gates.

## Next action

Complete and independently verify the full backup/restore package, then resume the P0 tasks in [outstanding work](OUTSTANDING_TASKS.md). Keep evidence in this repository so the next handover does not depend on chat history.
