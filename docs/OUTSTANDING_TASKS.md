# DLI-ONLINE outstanding tasks

Ordered by release dependency and risk. These items are evidence-backed; operational values still marked unresolved must not be inferred.

## P0 — release blockers

1. **Complete the production recovery package and prove restore.** Existing private R2 copy is 13 objects / 2,511,338 bytes. Inventory missing database schema, migration history and Auth recovery coverage; produce a consistent backup, verify object hashes, restore database/Auth/private Storage to isolated staging, and record evidence. Do not change production data until the restore is proven. See [deployment](DEPLOYMENT_STATUS.md) and [issue #28](https://github.com/william-idam-inya/dli-platform/issues/28).
2. **Close the academic identity gap.** Resolve [issue #36](https://github.com/william-idam-inya/dli-platform/issues/36): canonical teaching class/course-offering mapping, transactionally consistent membership, and negative RLS tests for unrelated roles/classes. Do not silently migrate memberships.
3. **Complete independent role and device acceptance.** Use authorized synthetic test identities for DLI Founder, Admin, Assistant Admin, Tutor, Free Student and Paid Student; verify the distinct canvas themes, RLS-scoped Drive links, broadcast draft/review flow, private messages, quiz answers, attendance and revoked access on desktop and mobile.
4. **Resolve the attachment deletion policy defect in development first.** [Issue #31](https://github.com/william-idam-inya/dli-platform/issues/31) reports an uncorrelated `dli_direct_files_remove_unlinked` condition. Preserve applied migration immutability; create a new migration only after current schema review, test in isolated staging, verify orphan/attached/cross-user cases, then inspect advisors. Production remains unchanged.
5. **Fix and verify development Auth recovery redirect.** Follow [issue #44](https://github.com/william-idam-inya/dli-platform/issues/44) for the development Supabase project only; inspect Site URL, allowlist and reset template in the Dashboard, send one new QA recovery email, and verify HTTPS reset. The connected tool lacks these Auth settings and template controls.

## P1 — finish staged PR and release preparation

6. **Review and advance PR #130.** The Q85 overhaul and Q83–Q85 migrations are staged on the existing Q82 branch and applied only to `dli-platform-dev`; verify the exact new PR/QA checks and review the authenticated preview. The approved 13-object R2 copy exists, while the complete backup/restore package remains incomplete. Never merge or deploy the app to production before blocker #1 is closed.
7. **Complete the visual audit and selectively consolidate CSS.** The Q85 shared shell and role palette are implemented; verify every workspace on desktop/mobile and test empty/error/loading states with authorized role accounts. Page-specific styles remain, and Q74 still has conflicts. Replace remaining native dialogs in a separate guarded pass; preserve cancellation semantics and financial safeguards.
8. **Audit overlapping/superseded PRs.** Compare unique changes in #107 and #108 with merged Q72/Q73 and Q82 before closure; retain #95 (Paystack) and #93 (RealtimeKit) out of the release because their directions conflict with current manual payment/call retirement requirements.
9. **Configure actual academic operations.** Confirm final WAT schedule, tutor/class roster, separate Mathematics/Biology Meet links, authorized Google Drive folders, past-question videos/quizzes, Friday assessment and Saturday free class. Seed only through authorized workspaces after operational approval. Do not invent tutor-pay unit or payment date.

## P2 — future features

10. **Validate global media search coverage.** Exercise Q64 search/index/RPC across approved file types and roles; test private preview authorization, paging, empty/error states and performance with synthetic data. Avoid duplicate indexing.
11. **Decide offline push/private group messaging separately.** Broadcast channels are role-targeted announcements, not open group chats. Follow issue #58 privacy, consent, safeguarding and real-device acceptance requirements before adding group messaging or off-session push.
12. **Design permanent account erasure only after retention review.** Follow issue #56; current reversible archive remains the implemented lifecycle operation.

## Close criteria for the current recovery stage

- Register files are committed alongside the active Q82/Q85 PR branch.
- The local test report records exact commands and results for the latest PR head.
- Production remains unchanged; `dli-platform-dev` holds the Q83–Q85 QA migrations.
- The next maintainer can identify every blocker from this file without relying on chat history.
