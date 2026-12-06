# DLI-ONLINE outstanding tasks

Ordered by release dependency and risk. These items are evidence-backed; operational values still marked unresolved must not be inferred.

## P0 — release blockers

1. **Complete the production recovery package and prove restore.** Existing private R2 copy is 13 objects / 2,511,338 bytes: `roles.sql`, `schema.sql`, `data.sql` and 10 private Storage objects. The current object inventory matches live private-storage counts; an independent full restore of database, Auth/configuration and Storage has not been verified. Do not change production data until recovery is proven. See [deployment](DEPLOYMENT_STATUS.md) and [issue #28](https://github.com/william-idam-inya/dli-platform/issues/28).
2. **Close the academic identity gap.** Resolve [issue #36](https://github.com/william-idam-inya/dli-platform/issues/36): canonical teaching class/course-offering mapping, transactionally consistent membership, and negative RLS tests for unrelated roles/classes. Do not silently migrate memberships.
3. **Provision QA acceptance data and complete role/device review.** Current development/QA aggregate has one active Owner, Admin, Tutor and Student, but no Assistant Admin, paid entitlement, teaching classes, memberships, Drive links, broadcasts or Meet records. Establish authorized synthetic test identities and fixtures for all six role views; verify canvas themes, RLS-scoped Drive links, broadcast draft/review, private messages, Drive-hosted lesson/quiz materials, attendance and revoked access on desktop/mobile. Do not use production identities or records as fixtures.
4. **Resolve the attachment deletion policy defect in development first.** [Issue #31](https://github.com/william-idam-inya/dli-platform/issues/31) reports an uncorrelated `dli_direct_files_remove_unlinked` condition. Preserve applied migration immutability; create a new migration only after current schema review, test in isolated staging, verify orphan/attached/cross-user cases, then inspect advisors. Production remains unchanged.
5. **Fix and verify development Auth recovery redirect.** Follow [issue #44](https://github.com/william-idam-inya/dli-platform/issues/44) for the development Supabase project only; inspect Site URL, allowlist and reset template in the Dashboard, send one new QA recovery email, and verify HTTPS reset. The connected tool lacks these Auth settings and template controls.

## P1 — finish staged PR and release preparation

6. **Review and advance PR #130.** The Q82/Q86 overhaul and Q83–Q86 migrations are staged on the existing branch and applied only to `dli-platform-dev`. Application/migration commit `1602bed` passed hosted validation run `47592691529` and deployed to QA preview `96034c22`. The shared shell keeps page sections inline and has one role-filtered sidebar; Drive lessons, historical quiz data/RLS, and the Google Meet route remain guarded. Authenticated role review awaits authorized QA access. The 13-object R2 copy exists, while independent full restore remains unverified. Never merge or deploy to production before blocker #1 is closed.
7. **Complete the visual audit and selectively consolidate CSS.** The Q85 shared shell, role palette and unified messaging/search surfaces are implemented and source-guarded; the QA sign-in surface was previously visually checked at 390 × 844 with no horizontal overflow. The global focus overlay, shadowed declarations and retired Q36 theme were removed; Q82 uses a shared accessible, fail-closed confirmation/prompt service and CI regression guard. The latest nested-route page-title fix passed hosted validation and QA delivery. Authenticated workspaces and their empty/error/loading states remain unreviewed because QA credentials are unavailable. Q74 still has conflicts.
8. **Audit overlapping/superseded PRs.** Compare unique changes in #107 and #108 with merged Q72/Q73 and Q82 before closure; retain #95 (Paystack) and #93 (RealtimeKit) out of the release because their directions conflict with current manual payment/call retirement requirements.
9. **Configure actual academic operations.** Confirm final WAT schedule, tutor/class roster, separate Mathematics/Biology Meet links, authorized Google Drive folders, past-question videos/quizzes, Friday assessment and Saturday free class. Seed only through authorized workspaces after operational approval. Do not invent tutor-pay unit or payment date.

## P2 — future features

10. **Validate global media search coverage.** Exercise Q64 search/index/RPC across approved file types and roles; test private preview authorization, paging, empty/error states and performance with synthetic data. Avoid duplicate indexing.
11. **Decide offline push/private group messaging separately.** Broadcast channels are role-targeted announcements, not open group chats. Follow issue #58 privacy, consent, safeguarding and real-device acceptance requirements before adding group messaging or off-session push.
12. **Design permanent account erasure only after retention review.** Follow issue #56; current reversible archive remains the implemented lifecycle operation.

## Close criteria for the current recovery stage

- Register files are committed alongside the active Q82/Q86 PR branch.
- The local test report records exact commands and results for the latest PR head.
- Production remains unchanged; `dli-platform-dev` holds the Q83–Q86 QA migrations.
- The next maintainer can identify every blocker from this file without relying on chat history.
