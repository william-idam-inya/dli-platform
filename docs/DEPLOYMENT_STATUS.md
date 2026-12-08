# DLI-ONLINE deployment and recovery status

Last checked: 2026-12-08 (Africa/Lagos).

## Student-only access release

The app uses one Student role label. Student workspace routes and data require an approved entitlement row; profile setup and plan/payment application remain available before approval. Migration `20261208071534_student_only_paid_access.sql` removed the legacy entitlement tier, disabled the retired Free Demo/Scholars Club paths and revoked the old unscoped application RPC in production. The matching frontend is live from PR #137.

## Production release

- Cloudflare Pages project: `dli-platform-prod`; production branch: `main`; URL: https://dli-platform-prod.pages.dev.
- PR #137 merged to `main` as `617a095bb3cdfddfa6e290ddb7ed934bd1aff5eb`; GitHub validation passed all 78 checks, including TypeScript and the production bundle build.
- Cloudflare Pages production deployment `f3962980-39bd-4656-bfdd-4a5ae2394468` built and deployed successfully from that exact commit. Every deployment stage passed. The production site was opened in a signed-in Admin browser: the People view shows one `Students` category and the Overview dashboard has no Platform Updates strip. The DLI decorative image is visible on the navigation and workspace cards while the deep blue content canvas remains clear.
- The Q82 application redesign was merged in PR #130. Q91/Q92 production access fixes were merged in PR #134 at `cd110cf044decd90ce2bf85f75e59227659dc27f`.
- The Q91/Q92 runtime release built from PR #134's merge commit as Cloudflare Pages deployment `4c681663-5b7d-49b4-b7cc-94c3639b4a11`. The follow-up docs-only PR #135 commit `20ce3f6f4edb773f0a900d384d7152373ebc7a9b` deployed successfully as `59bc90b6-488d-4baf-841d-bac330955674`; all deployment stages passed. The production URL `https://dli-platform-prod.pages.dev/academics` returned HTTP 200 with `text/html; charset=utf-8` after that build.
- GitHub validation for PR #134 completed successfully. The release branch fixed the K6 migration-integrity gate by recording hashes for Q90-Q92.
- Q93 permanent-delete controls were applied to production at migration `20261208115431`; `admin-manage-users` is deployed as version 11 with JWT verification enabled. The migration changed schema and added guarded operations but deleted no existing records. The matching frontend is included in PR #137.

## Database status

- Production Supabase `thoinmwqxmqxrnywjuxq` is healthy at 147 migration records through `q93_admin_permanent_delete_controls` (`20261208115431`). Production has 1 active course offering and zero teaching classes, class members, student enrolments, or tutor assignments.
- QA Supabase `pbepbcdkrdqnepvcwtyw` is healthy at 143 records through Q92. Its ledger differs from production: QA contains Q91/Q92 but not Q90, while production contains Q90/Q91/Q92.
- Q91 grants UPDATE on only `teaching_classes.offering_id` and uses an Admin-only trigger for initial linking. Q92 grants only the `student_enrolments` columns used by the Q10A roster-reconcile RPC; table-wide INSERT/UPDATE remains false. Q10A remains SECURITY INVOKER.
- Both migrations passed rollback-only QA acceptance and were applied to production. Production verification confirmed the column grants, trigger, RPC privileges, healthy status, and unchanged academic data; no production test records were created.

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

The frontend release is live on Cloudflare Pages. Student-only access and Q93 schema/function changes are also in production. The full recovery package remains incomplete because Supabase Auth configuration was not included in the verified restore. No permanent deletion has been performed.
