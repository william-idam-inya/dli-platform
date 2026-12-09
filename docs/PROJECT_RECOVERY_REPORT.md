# DLI-ONLINE project recovery report

Updated 2026-12-06 (Africa/Lagos) from the repository, GitHub, Supabase, Cloudflare and read-only browser checks. See the linked register files for detail and acceptance criteria.

## 1. Current repository state

- Repository: `william-idam-inya/dli-platform`; 1,875 reachable commits; 155 remote branches (156 remote refs including `origin/HEAD`); 124 pull requests examined across two pages.
- Active continuation branch: `codex/q82-class-course-outlines`, continuing PR #130. Q88 commit `65999545d93259dafa0b93f4dcb549236fbd189e` passed hosted run #1970; its release-note follow-up passed #1971. Q89 is applied to QA only; hosted no-deploy validation run #1973 passed for commit `04ad228`. Frontend foundation commit `c6c458494511eee03e6fb6ee861daae37fccd47e` remains the QA app build. Separate Q75 worktree at `40786cf` was not altered.
- Q82 is a large existing React/TypeScript/Vite application with Supabase and Cloudflare; no replatforming is warranted. See [architecture](ARCHITECTURE.md).

## 2. Recovered development history

- Q72 UI/auth and Q73 metadata cleanup merged through PRs #120 and #121; commits `31bfd3e` and `7798d45` verified as historical leads.
- Q74 consolidation remains open as PR #122. Q75 captures the latest product tutorial rules; Q82/PR #130 stages workspace changes, external quiz links, call retirement and Q83 meeting distribution.
- `30d746d` is Q50 RealtimeKit readiness, not current direction for calling. Full timeline and all open PRs: [development history](DEVELOPMENT_HISTORY.md).

## 3. Most recent unfinished instruction

The recovery requirement remains to release only after safe production gates. PR #130 remains open; Q83–Q89 and the notification function update are applied only to the existing development/QA project. Q86 revokes API access to retained legacy RealtimeKit functions without deleting them or related data. Q87 corrects the attachment cleanup policy; Q88 scopes class archive revocation to the linked offerings of that class group; Q89 enforces complete timetable coverage in the protected save RPC. The Q88 follow-up passed no-deploy validation run #1970 and Q89 passed run #1973. The QA notification cron returns HTTP 200. The required complete database/Auth/schema/migration-history backup and independent isolated restore were not completed, so production deployment did not proceed. Q75’s exact tutor-pay unit/timing and actual class/content setup also remain unresolved by the owner’s recorded instructions.

## 4. Completed and verified features

- The original Q75 rates are historical only. The 2026-12-09 owner decision replaces them with student and tutor terms entered per programme; applications use the selected programme fee and existing payment records remain intact. Payment review remains manual and no payout is automated.
- Q64 role-scoped media index and search infrastructure exists in source.
- Q72/Q73 UI/metadata work is merged; the current metadata verification script covers 36 pages.
- PR #130 implementation commit `c6c4584` passed hosted GitHub validation run #1968 and deployed to `https://fb921f50.dli-platform-qa.pages.dev`. The public sign-in page renders, but authenticated role views remain unreviewed because QA credentials are unavailable.
- Live production `/academics` rendered during a read-only browser check. This verifies delivery of that page only.

## 5. Partially implemented features

- Global media search, responsive role workspaces, academic class/offering behavior, private meeting workflow and authenticated mobile acceptance need further verification. The schema link and transactional publish path exist; static guards do not test actual RLS, private files or user-specific workflows. Q88 narrows archive revocation to the target class group in QA.
- Q82 uses shared accessible confirmation/prompt dialogs and one global navigation shell; the duplicate focus overlay and 674 lines of obsolete topbar/quick-action styles have been removed. Page-specific CSS layers remain, and Q74’s consolidation branch is not merge-ready against Q82.
- Q82/Q83 meeting direction is staged; production still has historical call/meeting schema and active functions pending a gated rollout.

## 6. Missing features or operations

- No real teaching classes, memberships, tutor assignments, student entitlements, external meetings, quizzes/submissions, sessions/attendance, assignments/submissions or lesson resources were found in the production aggregate snapshot.
- Final class schedules, staffing, separate Math/Biology meeting links, approved videos/quizzes and assessments are not seeded.
- Offline push after app closure, moderated group chat and permanent account erasure remain future work (issues #58 and #56).
- Issue #36 remains open for authenticated class/offering transaction and cross-role membership acceptance; the schema mapping is present and no memberships were backfilled.

## 7. Broken or regressed functionality

- No production outage was established. A read-only page render succeeded.
- Issue #31 documented an uncorrelated attachment-deletion RLS predicate. Q87 is applied in QA and the policy read-back confirms corrected correlation; trigger/FK safeguards remain. Orphan/attached/cross-user behavior verification and advisor review are outstanding; actual cross-user data exposure or evidence loss was not established.
- Issue #44 documents a development password recovery email redirecting to localhost. The relevant Supabase Auth URL/template settings were inaccessible through the connected management tools; it is not marked fixed.

## 8. Outstanding pull requests

Open PRs: #130 active Q82; #122 CSS/dialog consolidation; #108 and #107 overlapping older mobile/PWA work; #95 Paystack automation conflicting with manual-payment requirements; #93 RealtimeKit calls conflicting with the latest call-retirement direction. PRs #120 and #121 are merged. Details: [development history](DEVELOPMENT_HISTORY.md).

## 9. Database and migration status

- Supabase development and production both reported `ACTIVE_HEALTHY`.
- Development/QA: 141 applied migrations through Q89; production: 133 through Q82; production-only Q81 dispatch API key and environment-specific tables require explicit drift comparison.
- Production has 97 public tables and dev 99; listed public tables had RLS enabled. Production latest is Q82; Q83–Q89 are not applied.
- See [schema](DATABASE_SCHEMA.md) and [security findings](SECURITY_POLICIES.md).

## 10. Production deployment status

- Cloudflare Pages production served main commit `3516fbd42bbe27f8b2b3c2fd682e757dab7e24f8` on 2026-11-26 14:08 UTC.
- PR #130 is not deployed to production; implementation commit `c6c4584` is available at `https://fb921f50.dli-platform-qa.pages.dev`. Cloudflare confirms production Pages remains on main commit `3516fbd`.
- Existing approved private R2 backup copy: 13 objects, 2,511,338 bytes. Full backup coverage and isolated restore remain missing. No production deployment, migration or Edge Function change was performed; Q88 and Q89 were applied only to QA.

## 11. Security concerns

- Production Supabase Advisor reports leaked-password protection disabled and two authenticated SECURITY DEFINER functions; development reports seven such candidates. Review actual function checks before changing grants.
- Issue #31 deletion-policy correlation; issue #36 academic membership scope; issue #44 dev Auth recovery; incomplete backup/restore; and absent five-role live acceptance are open concerns.
- No secrets or user-level records were read into this report. Production figures above are aggregates only.

## 12. Prioritized roadmap

1. Complete full backup and prove isolated restore.
2. Resolve the academic identity/access gap and attachment-deletion policy in development with regression tests.
3. Fix development Auth recovery settings and verify with an authorized test identity.
4. Complete independent five-role API/RLS/Storage and device acceptance.
5. Review/advance PR #130; separately resolve Q74 integration conflicts and authenticated dialog tests.
6. Configure final academic timetable, staff, meeting links and content without inventing pay rules.
7. Revisit future offline push, group messaging and erasure only under their separate privacy/safeguarding requirements.

## 13. Unavailable resources or permissions

- No authorized development recovery test identity/password was supplied for private sign-in/reset flows, and authentication prompts cannot be bypassed.
- The Supabase connector does not expose hosted Auth URL Configuration/template controls or complete Auth+Storage snapshot/restore validation.
- Full isolated backup restore and five-role real-device acceptance were not available in this run.
- GitHub CLI is not installed. Connected GitHub read APIs and local Git were used instead.
- Production access was read-only during this task. No database, Auth, Edge Function, Pages deployment, payment or user-account mutation was made.
