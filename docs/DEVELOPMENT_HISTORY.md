# DLI-ONLINE development history

This is a verified milestone timeline, not a complete prose copy of all commits. The repository contains 1,875 reachable commits and 155 remote branches (156 remote refs including `origin/HEAD`) at recovery time. GitHub returned 124 pull requests across two pages; all six currently open PRs are listed below.

## Recovered milestones

| Date / stage | Evidence | Outcome and current status |
|---|---|---|
| 2026-11-16, Q50 | `docs/q50-production-realtimekit-readiness.md`; PR #95 | Production RealtimeKit work was gated. A later instruction retired in-app calling; PR #95 still proposes Paystack automation and conflicts with current manual-payment instructions. |
| 2026-11-18, Q64 | `docs/q64-global-media-search-20261118.md`; migrations `20261118142142_stage_q64_platform_media_scope_secure_view.sql` and `20261118144058_stage_q64b_platform_media_pagination.sql` | Role-scoped media index/search infrastructure exists in source. Full media coverage and role-based runtime acceptance remain unverified. |
| 2026-11-23, Q72 | merged PR #120; commits include `31bfd3e` | Global UI/auth hydration and responsive work merged to `main`. |
| 2026-11-23, Q73 | merged PR #121; commit `7798d45` | Visible technical/decorative metadata cleanup merged. The current Q73 check covers 36 pages. |
| 2026-11-23, Q74 | open PR #122, head `da3e80a97694d71c8ccbe08300ef83196d81cb54` | Proposes CSS consolidation and accessible replacement for browser-native confirm/prompt dialogs. Its own no-deploy CI passed. Q82 independently integrated the shared dialog behavior; the broader Q74 branch still conflicts with Q82 in `package.json`, app shell, quiz/announcement flows and multiple regression scripts, so it remains unmerged. |
| 2026-11-26, Q75 | `docs/q75-dli-online-comprehensive-tutorial-20261126.md`; commit `40786cf` | Tutorial requirements reconciled into source and guarded. Operational schedules, staffing, content and pay definitions remain unseeded/unfinalized. |
| 2026-11-26 to 2026-12-06, Q82/Q89 | PR #130; Q88 follow-up commit `65999545d93259dafa0b93f4dcb549236fbd189e`; frontend foundation commit `c6c458494511eee03e6fb6ee861daae37fccd47e`; workspace cleanup commit `06484d183850009ce5dec8723e8945a8ba3df82d`; mobile drawer fix `5e5fdb0c2347664f3ffdc0e72e62de6641714f85`; prior documentation snapshot `368c856` was validated on 2026-12-04 | Workspace/course outline update, Gemini quiz-link workflow, calling retirement, Q83 external meeting distribution, Q84/Q85 editorial shell and recovery-bundle changes staged in the open PR. Follow-up work unified sidebar search and messaging controls, added shared accessible confirmation/prompt dialogs with cancellation and CI guards, retired deprecated assignment/quiz submission UI while retaining historical data/RLS, and routed programme guidance through authorised Drive folders. The continuation removed the duplicate global focus/panel shortcut layer, 70 shadowed legacy declarations and the retired Q36 theme, corrected nested-route page titles, and removed conflicting announcement-ticker visibility rules. The latest CSS cleanup removed obsolete mobile bottom-navigation/dashboard styles, stale bottom-bar offsets, and an unimported font fallback while retaining safe-area padding; Q27/Q31/Q49 source guards now match the active sidebar/editorial layout. Q86 revoked API access to retained legacy RealtimeKit RPCs; Q87 fixed QA attachment-policy correlation; Q88 scopes academic archive revocation to the target class group; Q89 enforces complete and unique cohort-course coverage in the protected save RPC. Q87–Q89 are QA-only. QA `send-call-push` v10 now returns 200 for scheduled no-op dispatch. Run #1968 passed for frontend commit `c6c4584`; runs #1970/#1973 passed for Q88/Q89; run #1979 passed for `06484d1`; run #1981 passed for `5e5fdb0`. The prior QA Admin mobile review reproduced a recovery-screen crash on drawer open; the shell now mounts desktop/mobile search placements mutually exclusively. QA preview: `e1c21b7b`. Authenticated post-deploy acceptance and production recovery remain open gates. |

## Historical identifiers checked

- `31bfd3e` is part of merged Q72 work (PR #120); `7798d45` is part of merged Q73 work (PR #121).
- `30d746d` is the 2026-11-16 Q50 production RealtimeKit readiness commit; it remains a historical lead, not evidence that calling should be re-enabled.
- PR #130 remains open. Its active frontend branch now reaches `5e5fdb0`; Q88 and Q89 add QA-only academic integrity corrections. Production database and Edge Functions remain unchanged.

## 2026-12-06 mobile navigation follow-up

On the prior QA preview, an existing authenticated Admin session reproduced a recovery-screen crash when opening the mobile navigation drawer. The app shell mounted both desktop and mobile global search placements at once; the follow-up makes those placements mutually exclusive to keep one active Realtime subscription. The existing Q48 source guard and production build passed locally. Commit `5e5fdb0c2347664f3ffdc0e72e62de6641714f85` passed GitHub validation run #1981 and deployed to QA preview `e1c21b7b`. The new preview host presents the QA sign-in screen, so an authenticated post-deploy retest remains pending. Production is unchanged.

## Current open pull requests

| PR | Title | State and handling |
|---|---|---|
| [#130](https://github.com/william-idam-inya/dli-platform/pull/130) | Redesign DLI workspaces and external meeting workflow | Open, active continuation branch; Q88 passed no-deploy validation run #1970 and Q89 passed run #1973. Authenticated role acceptance and recovery gates remain outstanding. |
| [#122](https://github.com/william-idam-inya/dli-platform/pull/122) | Q74: Consolidate design CSS, remove override layers and native dialogs | Open; conflicts with Q82 and needs carefully reviewed integration plus authenticated staging acceptance. |
| [#108](https://github.com/william-idam-inya/dli-platform/pull/108) | Q63: global mobile full-width headers and metadata cleanup (QA first) | Open; overlaps later merged UI work. Audit whether any unique changes remain before disposition. |
| [#107](https://github.com/william-idam-inya/dli-platform/pull/107) | Q62 PWA + Q63 global mobile header/metadata cleanup (QA only) | Open; overlaps #108 and later merged work. Audit unique changes before disposition. |
| [#95](https://github.com/william-idam-inya/dli-platform/pull/95) | Q50: Paystack automated checkout/payroll and removal of manual payment flows (financial cutover gated) | Open; conflicts with current Q75/Q82 requirement for manual review and no automated payouts. Keep out of release. |
| [#93](https://github.com/william-idam-inya/dli-platform/pull/93) | Q49 development: real RealtimeKit conference media with private role-gated sessions | Open against a feature branch; superseded by current call retirement direction. Keep out of release. |

PR #120 and #121 are closed as merged. The remaining 118 historical PRs are available through the repository history; no claim is made that all historical branches are release-ready.

## Current source layout and operational flow

The app uses `src/App.tsx` for route composition, `src/components/AppShell.tsx` for shared workspaces, `src/auth/permissions.ts` and the navigation registries for UI permissions, and Supabase RLS/RPC/Edge Functions for data enforcement. Search uses `src/components/GlobalSearch.tsx`, `src/components/SearchBarWithMediaScope.tsx`, and the Q64 database view/functions. Current Q82 removes conference/call UI while leaving historical database records intact; Q83 moves meeting-detail distribution to owner-managed WhatsApp while keeping scheduling records in DLI.
