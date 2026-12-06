# DLI-ONLINE handover

Updated 2026-12-06 (Africa/Lagos).

## Start here

1. Read [deployment and recovery status](DEPLOYMENT_STATUS.md), [testing report](TESTING_REPORT.md), [project context](PROJECT_CONTEXT.md), [recovery report](PROJECT_RECOVERY_REPORT.md), [requirements](MASTER_REQUIREMENTS.md), and [outstanding tasks](OUTSTANDING_TASKS.md).
2. The Q82 release is live on production. PR #130 was merged to `main` as `f9912426037df179b9535325f65684449988f902`; Cloudflare Pages published successfully at https://dli-platform-prod.pages.dev.
3. Production Supabase `thoinmwqxmqxrnywjuxq` is at 141 migration records through Q90. Read the production migration and schema checks in the deployment report before making database changes.
4. For current pricing, timetable, and tutor-compensation directives, read `docs/q75-dli-online-comprehensive-tutorial-20261126.md`. Follow Q23/Q24 for manual payment and tutor payout rules.

## Current state

- The production site is live. The authenticated Admin overview was confirmed after deployment. The single sidebar, compact title/profile/notification header, announcement ticker, and redesigned dashboard cards rendered.\n- Supabase Edge Function `send-call-push` is on version 9; seven requests after redeployment returned HTTP 200. The current Supabase advisor reports no critical findings.
- The learning workspace routes authorized students to external Google Drive folders. In-app lesson upload, assignment-submission, and gradebook UI was retired while underlying records were preserved.
- Broadcast announcements, direct messages, and direct Google Meet links are part of the updated interface. Meet reminders are local UI; class invitations and outbound reminders remain owner-managed.
- Q83–Q90 are recorded in production. The migrations cover external meetings, Drive resources and visibility, retired RealtimeKit access RPCs, correlated attachment cleanup, class-scoped archive handling, complete cohort timetables, and removal of retired tables from the media index.
- Recovery of the R2 database export, Auth identities, Storage metadata, and private Storage blobs was verified in a disposable local Supabase stack. Supabase Dashboard Auth settings were not included in the backup.
- Production Supabase reports zero critical issues and two security warnings: leaked-password protection is disabled, and authenticated users can execute the user-scoped push-subscription SECURITY DEFINER function. Details and remediation links are in [deployment status](DEPLOYMENT_STATUS.md).
- Live Founder, Assistant Admin, Tutor, Free Student, and Paid Student acceptance remains incomplete because approved role identities were unavailable. Issue #36 tracks authenticated academic and cross-role acceptance. The source role matrix passed but does not establish live RLS behavior.
- Full route-by-route desktop/tablet/mobile accessibility review and owner-managed live class operations remain unverified. See [testing report](TESTING_REPORT.md).
- The release documents are recorded on `main`; the latest docs-only Cloudflare Pages deployment succeeded.
- The disposable local Supabase restore stack and its data volumes were stopped and removed. Generated SQL export and log artifacts remain in the Windows Temp workspace because automatic review rejected deleting that directory.

## Change record

This continuation completed the requested DLI-ONLINE production release. PR #130 was merged, Q83–Q89 were applied to production, the production Pages deployment succeeded, and the production Admin overview and key database invariants were checked afterward. Recovery evidence and remaining acceptance limits are recorded in the release documents.

## Next operational steps

1. Provide approved test identities for the five non-Admin roles, then complete live role acceptance and positive/negative RLS checks tracked by Issue #36.
2. Review the two Supabase warning findings and choose owner-approved settings/grants changes; do not make a broad permission change without validating the push subscription flow.
3. Export/document Supabase Dashboard Auth configuration separately so recovery instructions cover those project settings too.
4. Complete a full responsive and accessibility pass across authenticated routes and validate real class rosters, timetable, Drive links, attendance, and Meet operations with the owner.
