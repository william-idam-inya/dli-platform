# DLI-ONLINE outstanding tasks

Ordered by release dependency and risk. These items are evidence-backed; operational values still marked unresolved must not be inferred.

## P0 — release blockers

1. **Complete the production recovery package and prove restore.** Existing private R2 copy is 13 objects / 2,511,338 bytes: `roles.sql`, `schema.sql`, `data.sql` and 10 private Storage objects. The current object inventory matches live private-storage counts; an independent full restore of database, Auth/configuration and Storage has not been verified. Do not change production data until recovery is proven. See [deployment](DEPLOYMENT_STATUS.md) and [issue #28](https://github.com/william-idam-inya/dli-platform/issues/28).
2. **Complete academic-flow acceptance.** The class/offering mapping (Q10), transactional paid roster/tutor synchronization (Q34), group-scoped archive revocation (Q88) and server-side full-course timetable guard (Q89) are implemented; Q88/Q89 are applied to QA only. Close [issue #36](https://github.com/william-idam-inya/dli-platform/issues/36) after authorized end-to-end and negative cross-role access review. No legacy memberships were backfilled.
3. **Provision QA acceptance data and complete role/device review.** Current development/QA aggregate has one active Owner, Admin, Tutor and Student, but no Assistant Admin, paid entitlement, teaching classes, memberships, Drive links, broadcasts or Meet records. Establish authorized synthetic test identities and fixtures for all six role views; verify canvas themes, RLS-scoped Drive links, broadcast draft/review, private messages, Drive-hosted lesson/quiz materials, attendance and revoked access on desktop/mobile. Do not use production identities or records as fixtures.
4. **Complete the attachment deletion policy fix and production review.** [Issue #31](https://github.com/william-idam-inya/dli-platform/issues/31) reported an uncorrelated `dli_direct_files_remove_unlinked` condition. Q87 (`20261206015047`) is applied to the existing QA project; a read-only policy read-back confirms the predicate correlates `message.file_id` with `dli_direct_files.id` and still restricts deletion to the uploader. Production still has the original uncorrelated policy. Orphan/attached/cross-user behavior checks, advisor review and recovery-gated production application remain before closing the issue.
5. **Fix and verify development Auth recovery redirect.** Follow [issue #44](https://github.com/william-idam-inya/dli-platform/issues/44) for the development Supabase project only; inspect Site URL, allowlist and reset template in the Dashboard, send one new QA recovery email, and verify HTTPS reset. The connected tool lacks these Auth settings and template controls.

## P1 — finish staged PR and release preparation

6. **Review and advance PR #130.** The active Q82 branch contains Q83–Q89; these migrations are applied only to the existing development/QA project. Frontend commit `c6c4584` passed run #1968; Q88 passed #1970; Q89 passed #1973; workspace cleanup `06484d1` passed #1979; mobile drawer follow-up `5e5fdb0` passed #1981 and deployed to QA preview `e1c21b7b`. The prior QA Admin session reproduced the mobile drawer crash; authenticated retest of the fix remains pending because the latest preview host requires its separate QA sign-in. The 13-object R2 copy exists, while independent full restore remains unverified. Never merge or deploy to production before the recovery gate is closed.
7. **Complete the visual audit and selectively consolidate CSS.** The Q85 shared shell, role palette and unified messaging/search surfaces are implemented and source-guarded. Recent cleanup removed obsolete bottom-navigation/dashboard styles, stale mobile bottom-bar spacing, and unimported font fallbacks while preserving safe-area padding. The Q27/Q31/Q49 source guards now describe the active mobile sidebar, editorial dashboard and compact header. Read-only schema checks explain the QA Finance message: QA lacks the payout bank/proof tables present in production. The Q24 migration intentionally aborts while any legacy Finance Officer row remains; QA has one revoked record. Leave that account and its history untouched and do not bypass the migration guard. The QA Finance parity issue and authenticated drawer retest remain open. Q74 still has conflicts.
8. **Audit overlapping/superseded PRs.** Compare unique changes in #107 and #108 with merged Q72/Q73 and Q82 before closure; retain #95 (Paystack) and #93 (RealtimeKit) out of the release because their directions conflict with current manual payment/call retirement requirements.
9. **Configure actual academic operations.** Confirm final WAT schedule, tutor/class roster, separate Mathematics/Biology Meet links, authorized Google Drive folders, past-question videos/quizzes, Friday assessment and Saturday free class. Seed only through authorized workspaces after operational approval. Do not invent tutor-pay unit or payment date.

## P2 — future features

10. **Validate global media search coverage.** Exercise Q64 search/index/RPC across approved file types and roles; test private preview authorization, paging, empty/error states and performance with synthetic data. Avoid duplicate indexing.
11. **Decide offline push/private group messaging separately.** Broadcast channels are role-targeted announcements, not open group chats. Follow issue #58 privacy, consent, safeguarding and real-device acceptance requirements before adding group messaging or off-session push.
12. **Design permanent account erasure only after retention review.** Follow issue #56; current reversible archive remains the implemented lifecycle operation.

## Close criteria for the current recovery stage

- Register files are committed alongside the active Q82/Q89 PR branch.
- Hosted run #1981 and QA Pages delivery for PR head `5e5fdb0` are recorded; the production build and existing Q48 source guard passed locally, with no new test suite added.
- Production remains unchanged; the existing QA project holds Q83–Q89.
- The next maintainer can identify every blocker from this file without relying on chat history.
