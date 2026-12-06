# DLI-ONLINE testing and release report

Updated: 2026-12-06 (Africa/Lagos). Production release: PR #130, merge commit `f9912426037df179b9535325f65684449988f902`.

## Release verification

| Check | Result | Evidence and limit |
|---|---|---|
| GitHub CI for release candidate | Passed | TypeScript, source guards, browser bundle, migration integrity, and configured build checks passed on the release candidate before merge. |
| Cloudflare Pages production deployment | Passed | Project `dli-platform-prod` published deployment `ddc10ab9-3da8-4fb9-b3ed-78ae12f7a144` from `main` at the merge commit. |
| Production page delivery | Passed | `https://dli-platform-prod.pages.dev/academics` returned HTTP 200. |
| Production Admin visual check | Passed | Authenticated Admin dashboard loaded after refresh. The canonical sidebar, compact header, announcement ticker, and redesigned overview cards were visible. This verifies the Admin overview, not every route or role. |
| Production migration history | Passed | 140 migrations through Q89; the seven Q83–Q89 source versions and names were recorded. |
| Production schema/function checks | Passed | Confirmed Drive-folder resources and urgent-announcement field, retired conference RPC permission, external-meeting RPC access, attachment cleanup correlation, and protected timetable save. |
| Supabase critical security issues | Passed | No critical findings reported. Two warning-level findings are listed below. |
| Backup restore | Passed with limits | Restored schema, rows, Auth identities and Storage metadata into an isolated local Supabase stack. All 135 SQL-table counts matched the backup there. The local Auth image lacked two columns for the empty `auth.custom_oauth_providers` table, so that empty table's COPY block was omitted. |
| Private Storage recovery | Passed | All 10 private objects were retrieved and verified by size and MD5 against R2 ETags; total 1,726,007 bytes. |
| Production/backup row comparison | Reviewed | 131 of 135 table counts match. Expected ephemeral differences: sessions 4→3; MFA AMR claims 4→3; refresh tokens 90→12; push outbox 33→0. |
| Source role matrix | Passed | 26 role cases and 27 guarded routes. This is source-level checking, not live database RLS impersonation. |
| Targeted mobile QA | Passed | Prior authenticated QA Admin checks verified the drawer and class form at 390 × 844 without horizontal overflow, plus Finance plan copy. This was targeted QA review, not a full device/accessibility audit. |

## Production security warnings

The production Supabase advisor reported no critical findings and two warning-level findings:

1. **Leaked Password Protection disabled.** Auth is not checking new passwords against known compromised-password lists. See the [Supabase Auth password security guide](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).
2. **Authenticated SECURITY DEFINER function.** Signed-in users can execute `public.dli_register_push_subscription(...)`. Its implementation scopes writes to `auth.uid()`, validates payloads, and prevents modifying another user's subscription. Review the [database linter guidance](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable) before changing the grant or function mode.

## Acceptance work not completed

- Authenticated Founder, Assistant Admin, Tutor, Free Student, and Paid Student live acceptance was not performed because authorized identities for those roles were unavailable.
- Positive and negative live RLS checks for class Drive links, broadcasts, and cross-class access remain open under Issue #36.
- The production Admin dashboard was reviewed; not every authenticated page, device size, or accessibility path was reviewed.
- Supabase Dashboard Auth settings were not included in the R2 backup and were not independently exported/restored.
- Owner-managed class rosters, schedule, Drive folders, content, attendance, and live Meet operations were not verified as production business workflows.

## QA evidence

Before release, the candidate's configured GitHub checks and Cloudflare Pages QA deployment passed. Existing source guards covered the shared shell, role routing, external Drive resources, announcements, meeting links, retired LMS UI, responsive sidebar, and migration integrity. QA had no authorized identities for all six roles and lacked live teaching fixtures, so QA source checks were not treated as live cross-role acceptance.

## Conclusion

The Q82 release is live in production and the available post-deployment delivery, Admin visual, migration, database, and recovery checks passed. The role-specific live acceptance and warnings above remain explicitly unverified or unresolved.
