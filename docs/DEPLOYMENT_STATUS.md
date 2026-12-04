# DLI-ONLINE deployment and recovery status

Last checked: 2026-12-04 (Africa/Lagos).

## Production

- Cloudflare Pages project: `dli-platform-prod`; production branch `main`.
- Latest production Pages deployment observed: 2026-11-26 14:08:11 UTC, commit `3516fbd42bbe27f8b2b3c2fd682e757dab7e24f8` (“Connect classes, subjects, and course outlines”). It is not Q82 PR #130.
- Production Supabase `thoinmwqxmqxrnywjuxq` is `ACTIVE_HEALTHY` with 133 migrations through Q82. Q83 is not applied; production Edge Functions were not changed in this recovery stage.
- The live `/academics` page rendered successfully in the read-only browser check. This confirms page delivery, not authenticated role flows or academic operations.

## Current release candidate

- PR #130 remains open; application changes are at `2b96356788a6b087c05e7f2d573ab767ce3052b4`, with this recovery register on the same branch.
- On 2026-12-04, `TypeScript, source guards and browser bundle` and `Cloudflare Pages: dli-platform-qa` succeeded for documentation commit `368c856`. Cloudflare deployed the QA branch preview. A read-only browser check of `/academics` redirected to the branded `/login` page because the browser was unauthenticated; there were no console warnings or errors. This does not verify authenticated roles or production. The source validation workflow does not deploy.
- PR #130 stages Q83 and updated functions/UI only. Merging the PR is configured to trigger production Pages; its database migration is a separate production release risk.

## Backup and recovery

- The prior task’s approved copy to private Cloudflare R2 contains 13 objects totaling 2,511,338 bytes at `production-backups/2026-12-01` in bucket `dli-platform-storage-and-backups`; prior inventory/hash verification found the objects present. The managed `r2.dev` public domain is disabled.
- That copy does not complete the recovery gate: an independently verified database schema/data and migration-history export, Auth recovery coverage, and isolated restore of database/Auth/private Storage are not evidenced.
- The open PR description still says the production backup files have not been uploaded. That sentence is stale relative to the verified 13-object copy; the full backup/restore gate remains open regardless.
- No password or one-time authentication material was available for an isolated restore. Do not bypass a hidden credential prompt or claim restoration was tested.

## Release gate

Production database/Edge Function release remains blocked until the complete backup package is independently restored in isolated staging, migration compatibility and security findings are reviewed, role-based acceptance passes, and the owner’s formal go/no-go is recorded. No deployment, migration, Auth change, Edge Function update, payment, or live enrollment was performed in this task.
