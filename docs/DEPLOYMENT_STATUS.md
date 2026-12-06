# DLI-ONLINE deployment and recovery status

Last checked: 2026-12-06 (Africa/Lagos).

## Production

- Cloudflare Pages project: `dli-platform-prod`; production branch `main`.
- Latest production Pages deployment observed: 2026-11-26 14:08:11 UTC, commit `3516fbd42bbe27f8b2b3c2fd682e757dab7e24f8` (“Connect classes, subjects, and course outlines”). It is not Q82 PR #130.
- Production Supabase `thoinmwqxmqxrnywjuxq` is `ACTIVE_HEALTHY` with 133 migrations through Q82. Q83–Q89 are not applied; production Edge Functions were not changed in this recovery stage.
- The live `/academics` page rendered successfully in the read-only browser check. This confirms page delivery, not authenticated role flows or academic operations.

## Current release candidate

- PR #130 remains open. Q88 implementation commit `65999545d93259dafa0b93f4dcb549236fbd189e` passed hosted run #1970; the release-note follow-up passed run #1971. Q89 is applied only to QA and passed hosted no-deploy validation run #1973 for `04ad228`. The frontend foundation commit `c6c4584` is available at QA preview `https://fb921f50.dli-platform-qa.pages.dev`, and its sign-in page rendered. Q88/Q89 change QA database functions only.
- Q83–Q89 and the changed `send-call-push` Edge Function are applied only to the existing development/QA project. Q87's corrected deletion policy, Q88's class-group-scoped archive function, and Q89's complete timetable guards were read back from QA. Production still has the original uncorrelated policy. QA function version 10 is active and recent scheduled cron calls return HTTP 200. Authenticated role dashboards remain unverified because QA sign-in credentials are unavailable. Cloudflare confirms production's active `main` deployment remains commit `3516fbd`; production Supabase is unchanged.
- Merging PR #130 triggers production Pages, while the database/Edge Function rollout remains a separate production release risk.

## Backup and recovery

- The private Cloudflare R2 copy contains 13 objects totaling 2,511,338 bytes at `production-backups/2026-12-01` in bucket `dli-platform-storage-and-backups`: `roles.sql`, `schema.sql`, `data.sql`, and 10 private Storage objects. The inventory matches the live private-object counts. The managed `r2.dev` public domain is disabled.
- The copy does not complete the recovery gate: no independent isolated restore of database rows, Auth identities/configuration, and private Storage bytes has been verified. Production remains on Q82; Q83–Q89, the corrected attachment policy and the changed Edge Function have not been applied to production.
- The local Supabase CLI has no access token in this workspace, and `pg_dump` is not installed. No production database export or restore was attempted from this environment.
- The open PR description records the R2 copy and the remaining restore gate.
- No password or one-time authentication material was available for an isolated restore. Do not bypass a hidden credential prompt or claim restoration was tested.

## Release gate

Production release remains held until the existing recovery copy is independently restored in an approved isolated target and the Q83–Q89 migration/security compatibility is reviewed against production. The QA build is available at `https://fb921f50.dli-platform-qa.pages.dev`; authenticated role flows were not verified. No production deployment, migration, Auth change, Edge Function update, payment, or live enrollment was performed in this task.
