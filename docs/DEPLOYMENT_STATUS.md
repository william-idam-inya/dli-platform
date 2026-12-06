# DLI-ONLINE deployment and recovery status

Last checked: 2026-12-06 (Africa/Lagos).

## Production release

- Cloudflare Pages project: `dli-platform-prod`; production branch: `main`.
- Production URL: https://dli-platform-prod.pages.dev
- Q82 release PR #130 was merged to `main` as commit `f9912426037df179b9535325f65684449988f902`.
- Cloudflare Pages published deployment `ddc10ab9-3da8-4fb9-b3ed-78ae12f7a144` successfully from that commit. The production `/academics` route returned HTTP 200.
- Production Supabase project `thoinmwqxmqxrnywjuxq` now records 140 migrations through Q89. Q83–Q89 were reviewed against the source migrations, applied, and checked after application.
- The signed-in production Admin dashboard was reloaded and visually confirmed after the release. The single sidebar, compact top bar, announcement ticker, and redesigned overview cards rendered.

## Production database changes

Applied to production in order:

1. `20261204152915_stage_q83_external_meeting_manual_distribution`
2. `20261204152929_q84_editorial_drive_resources_and_urgent_broadcasts`
3. `20261204153300_q85_drive_visibility_paid_class_guard`
4. `20261206011824_q86_retire_legacy_realtimekit_rpc`
5. `20261206015047_q87_correlate_message_attachment_cleanup_policy`
6. `20261206144911_q88_scope_class_archive_to_group_offerings`
7. `20261206152336_q89_enforce_complete_cohort_timetable`

Post-application checks confirmed the Drive-folder table and urgent announcement field, removal of authenticated execution from the legacy conference RPC, authenticated access to the intended external-meeting RPC, the correlated attachment cleanup policy, and the protected timetable-save function. Supabase's critical issue count is zero.

## Backup and recovery evidence

- The private R2 backup at `production-backups/2026-12-01/` contains 13 objects totaling 2,511,338 bytes: database SQL exports and 10 private Storage objects. SQL hashes matched the inventory.
- A disposable local Supabase 17 stack restored the database schema, Auth identities, Storage metadata, and rows. All 135 SQL table row counts matched the backup in the isolated restore. The only compatibility adjustment was skipping COPY for the empty production `auth.custom_oauth_providers` table because the local Auth image has a different column set.
- All 10 private Storage objects were retrieved and verified against R2 ETags by size and MD5; total bytes: 1,726,007.
- Production counts matched the backup in 131 of 135 SQL tables. Differences were confined to ephemeral Auth session/refresh-token records and the push outbox: `auth.sessions` 4→3, `auth.mfa_amr_claims` 4→3, `auth.refresh_tokens` 90→12, and `public.dli_push_outbox` 33→0.
- The database and object recovery was tested. Supabase Dashboard Auth settings were not part of the backup and were not independently exported/restored.
- The disposable local Supabase restore stack and its data volumes were stopped and removed after verification. Generated SQL export and log files remain in the Windows Temp workspace because automatic review rejected deleting that directory; see the closeout note in the handover.

## Remaining acceptance work

- Production Admin overview was visually checked. Live acceptance for Founder, Assistant Admin, Tutor, Free Student, and Paid Student is still incomplete because approved identities for those roles were unavailable. Source-level role guards are not a substitute for live role and RLS checks.
- Issue #36 remains open for authenticated class, offering, and cross-role acceptance. Do not report those workflows as passed until tested with authorized accounts.
- Full desktop/tablet/mobile accessibility review across every authenticated route remains incomplete; prior QA evidence covered targeted Admin pages and the 390 × 844 mobile view.
- Backup evidence covers database data and private Storage objects, but not Supabase Dashboard Auth configuration.

## Current security warnings

The production Supabase security advisor reports no critical findings and two warnings:

- Leaked Password Protection is disabled. Supabase Auth does not currently check new passwords against known compromised-password lists. Remediation is in the [Supabase Auth password security guide](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).
- Authenticated users can execute `public.dli_register_push_subscription(...)`, a SECURITY DEFINER function. Its implementation scopes writes to `auth.uid()`, validates the payload, and prevents changing another user's subscription. Review the [database linter guidance](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable) before changing the grant or function mode.

## Release decision

The owner requested a production release, and the release was published. The live Admin view and database migration state were checked afterward. Remaining role acceptance and the two security warnings are documented above; they do not change the observed deployment status.
