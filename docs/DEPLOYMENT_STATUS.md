# DLI-ONLINE deployment and recovery status

Last checked: 2026-12-06 (Africa/Lagos).

## Production

- Cloudflare Pages project: `dli-platform-prod`; production branch `main`.
- Latest production Pages deployment observed: 2026-11-26 14:08:11 UTC, commit `3516fbd42bbe27f8b2b3c2fd682e757dab7e24f8` (“Connect classes, subjects, and course outlines”). It is not Q82 PR #130.
- Production Supabase `thoinmwqxmqxrnywjuxq` is `ACTIVE_HEALTHY` with 133 migrations through Q82. Q83 is not applied; production Edge Functions were not changed in this recovery stage.
- The live `/academics` page rendered successfully in the read-only browser check. This confirms page delivery, not authenticated role flows or academic operations.

## Current release candidate

- PR #130 remains open at application commit `8510b7353b94c11b8a879b87ef72c5748d1b4159`; GitHub validation run `47588575787` completed successfully, and Cloudflare completed the QA build and deploy.
- Latest QA preview: `https://d3ea472c.dli-platform-qa.pages.dev`; branch alias: `https://codex-q82-class-course-outli.dli-platform-qa.pages.dev`. The preview renders the branded sign-in page and clearly uses a separate QA account directory. No production credentials were entered. Authenticated role dashboards remain unverified because QA sign-in credentials are unavailable. Production Pages and production Supabase remain unchanged.
- PR #130 stages Q83–Q85 and a changed Edge Function. Merging the PR triggers production Pages; its database/Edge Function rollout remains a separate production release risk.

## Backup and recovery

- The private Cloudflare R2 copy contains 13 objects totaling 2,511,338 bytes at `production-backups/2026-12-01` in bucket `dli-platform-storage-and-backups`: `roles.sql`, `schema.sql`, `data.sql`, and 10 private Storage objects. The inventory matches the live private-object counts. The managed `r2.dev` public domain is disabled.
- The copy does not complete the recovery gate: no independent isolated restore of database rows, Auth identities/configuration, and private Storage bytes has been verified. Production remains on Q82; Q83–Q85 and the changed Edge Function have not been applied to production.
- The local Supabase CLI has no access token in this workspace, and `pg_dump` is not installed. No production database export or restore was attempted from this environment.
- The open PR description still needs to be aligned with the verified R2 copy; the full backup/restore gate remains open regardless.
- No password or one-time authentication material was available for an isolated restore. Do not bypass a hidden credential prompt or claim restoration was tested.

## Release gate

Production release remains held until the existing recovery copy is independently restored in an approved isolated target and the Q83–Q85 migration/security compatibility is reviewed against production. The latest QA build is available for review, but authenticated role flows were not verified. No production deployment, migration, Auth change, Edge Function update, payment, or live enrollment was performed in this task.
