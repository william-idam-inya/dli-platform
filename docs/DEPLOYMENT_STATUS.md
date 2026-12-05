# DLI-ONLINE deployment and recovery status

Last checked: 2026-12-06 (Africa/Lagos).

## Production

- Cloudflare Pages project: `dli-platform-prod`; production branch `main`.
- Latest production Pages deployment observed: 2026-11-26 14:08:11 UTC, commit `3516fbd42bbe27f8b2b3c2fd682e757dab7e24f8` (“Connect classes, subjects, and course outlines”). It is not Q82 PR #130.
- Production Supabase `thoinmwqxmqxrnywjuxq` is `ACTIVE_HEALTHY` with 133 migrations through Q82. Q83 is not applied; production Edge Functions were not changed in this recovery stage.
- The live `/academics` page rendered successfully in the read-only browser check. This confirms page delivery, not authenticated role flows or academic operations.

## Current release candidate

- PR #130 remains open at application commit `84c8321038ffe974d95903e0b7a581a507ba3143`; the full source validation workflow and Cloudflare QA deployment succeeded.
- QA preview for `84c8321`: `https://c5107600.dli-platform-qa.pages.dev`; branch alias: `https://codex-q82-class-course-outli.dli-platform-qa.pages.dev`. The previous app preview rendered the branded sign-in page on desktop and at a 390 × 844 viewport with no horizontal overflow. Authenticated role flows remain unverified because separate QA accounts were unavailable. Production Pages and production Supabase remain unchanged.
- PR #130 stages Q83 and updated functions/UI only. Merging the PR is configured to trigger production Pages; its database migration is a separate production release risk.

## Backup and recovery

- The prior task’s approved copy to private Cloudflare R2 contains 13 objects totaling 2,511,338 bytes at `production-backups/2026-12-01` in bucket `dli-platform-storage-and-backups`; prior inventory/hash verification found the objects present. The managed `r2.dev` public domain is disabled.
- That copy does not complete the recovery gate: an independently verified database schema/data and migration-history export, Auth recovery coverage, and isolated restore of database/Auth/private Storage are not evidenced.
- The local Supabase CLI has no access token in this workspace, and `pg_dump` is not installed. No production database export or restore was attempted from this environment.
- The open PR description still says the production backup files have not been uploaded. That sentence is stale relative to the verified 13-object copy; the full backup/restore gate remains open regardless.
- No password or one-time authentication material was available for an isolated restore. Do not bypass a hidden credential prompt or claim restoration was tested.

## Release gate

Production database/Edge Function release remains blocked until the complete backup package is independently restored in isolated staging, migration compatibility and security findings are reviewed, role-based acceptance passes, and the owner’s formal go/no-go is recorded. No deployment, migration, Auth change, Edge Function update, payment, or live enrollment was performed in this task.
