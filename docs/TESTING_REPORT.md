# DLI-ONLINE testing report

## Q82 / Q89 QA candidate

Branch: `codex/q82-class-course-outlines`, continuing PR #130. Frontend commit `c6c458494511eee03e6fb6ee861daae37fccd47e` passed run #1968; Q88 passed #1970; Q89 passed #1973; workspace cleanup `06484d1` passed #1979. The mobile drawer follow-up `5e5fdb0c2347664f3ffdc0e72e62de6641714f85` passed GitHub validation run #1981. Latest commit `3edb7b106175e191555e7a50f9a557581eed2b68` passed local `npm run build` and Cloudflare Pages build/deploy, and is available at [QA preview](https://68cf297c.dli-platform-qa.pages.dev) and the [Q82 branch alias](https://codex-q82-class-course-outli.dli-platform-qa.pages.dev). Production has not been deployed or migrated.

| Check | Result | Evidence and limit |
|---|---|---|
| `npm run build` | Passed locally and in hosted workflow | The local production build passed; run #1981 installed locked dependencies, ran TypeScript, built and scanned the browser bundle, and completed configured source guards for commit `5e5fdb0`. No new test suite was added. |
| Q82 dialog guard and UI regression checks | Passed | `check:q82-confirmation-dialogs`, `check:q84-editorial-overhaul`, `check:q33-unified-classes`, `check:q39-messages-mobile`, `check:q48-header-overlap`, `check:q49-mobile-overlays`, `check:calling-disabled` and `check:q25-operational-hardening` passed. |
| GitHub `TypeScript, source guards and browser bundle` | Passed | Hosted validation run #1981 passed for `5e5fdb0`, including migration-integrity, TypeScript, Vite build, artifact checks and the production-release blocking gate. |
| Cloudflare Pages `dli-platform-qa` | Passed | Commit `5e5fdb0` is available at `e1c21b7b.dli-platform-qa.pages.dev` and the Q82 branch alias; the QA sign-in screen rendered. |
| Latest QA correction `3edb7b1` | Passed | Local `npm run build` and Cloudflare's configured `npm ci && npm run build` plus deploy stages passed. The Finance plan card now presents clear two-versus-six-subject copy at the Q82 alias without changing stored plan values. |
| Mobile sidebar search mount guard | Passed | The existing Q48 source guard now requires desktop and mobile placements to mount mutually exclusively. The Q48 guard and full production build passed. |
| Q25 operational hardening guard | Passed | Updated the stale assertion to verify the current direct-click browser permission handler and the explicit no-offline-background-service disclosure. The guard and the complete hosted workflow now pass. |
| `npm run check:role-matrix` | Passed | 26 role cases and 27 guarded routes. This is a source-level matrix, not live RLS impersonation. |
| `npm run check:q31-sidebar-navigation` | Passed | One canonical sidebar; the guard reads the active two-column editorial dashboard and one-column mobile layout; no duplicate header search/message shortcuts; old route redirects retained. |
| `node scripts/verify-q35-global-focus-roles-realtime.mjs` | Passed | Role, learning/finance safeguards, and retired conferencing route checks. |
| Workspace-flow regression guards | Passed | `verify-q15-production-ui`, Q35, Q36, Q37, Q42, Q44, Q46, Q71 and Q72 now assert one shared shell, inline page sections, responsive sidebar behavior, preserved dialogs and Google Meet routing. Q54 archive guard confirms historical call migrations remain pinned while retired calling UI stays absent. |
| `npm run check:q38-classes-mobile` / `check:q39-messages-mobile` | Passed | Existing class and direct-message mobile source contracts remain satisfied. |
| `npm run check:q48-header-overlap` / `check:q49-mobile-overlays` | Passed | Compact title/profile/notification header, persistent ticker, responsive geometry, drawer focus and private-evidence overlays verified at source level. |
| `npm run check:q50-prod-realtimekit` / `npm run check:q78-external-meetings` | Passed | No in-app media surface or outbound meeting-notification path; local attendee-visible Meet reminder remains read-only UI. |
| `node scripts/verify-q65-compact-topbar.mjs` / `npm run check:q84-editorial-overhaul` / `npm run check:q76-gemini-quizzes` | Passed | Role themes, minimal header, Drive routing, paid/free visibility, broadcasts, reminder, retired in-app quiz UI, retained Q76 tables/RLS migration and removal of deprecated LMS UI are guarded. |
| `npm run check:migration-integrity` | Passed locally and in hosted run #1973 | Q89 source is pinned in the migration manifest. Integrity evidence does not prove production parity or restore readiness. |
| Development/QA Supabase migration state | Passed | Q83–Q89 recorded on `pbepbcdkrdqnepvcwtyw`; read-only inspection confirms Q88 scopes archive revocation to class-linked offerings and Q89 enforces the full unique course timetable inside the protected save function. No class or student rows were changed. This does not establish production parity. |
| Scheduled notification dispatch | Passed in QA | Edge Function version 10 is active. Recent scheduled calls returned HTTP 200 after the missing-credentials no-op path; the current critical health check reports no findings. No manual function invocation was used. |

## QA visual review

The authenticated QA Admin session at the Q82 alias verified that the fixed mobile drawer opens, closes and reopens. The class creation form was visually confirmed at desktop and 390 × 844 with no horizontal overflow. Finance displays the corrected private-plan subject-scope copy while retaining the stored amount and revision. The same screen gives a truthful notice that secure payout records are unavailable in this QA workspace. No credentials, plan values, finance rows, roles or schema were changed during this review. QA lacks `dli_tutor_bank_accounts` and `dli_tutor_payout_proofs`, while production has both. QA also has one revoked `finance_officer` record; Q24 deliberately refuses to retire the role while any such record remains, even when revoked. No account identity was read and the guard was not bypassed. Development/QA has no Assistant Admin account or paid entitlement and no teaching classes, memberships, Drive links, broadcasts or external Meet records. Production remains unchanged.

## Not verified

- Authenticated Founder, Assistant Admin, Tutor, Free Student and Paid Student acceptance; QA currently supplies only the Admin session used for this visual review.
- Seeded QA fixtures or authorized test identities for all six role views; current development data has no class or communication records. Quiz and lesson materials must be validated through configured Drive folders, not an in-app quiz-submission screen.
- Live positive/negative RLS checks for class Drive links, broadcasts and cross-class access using authorized accounts.
- Full desktop/tablet/mobile and real-device accessibility review of every authenticated workspace; the Admin review covered the main pages with a targeted 390 × 844 check, not every route/device combination.
- Full backup restoration of schema, rows, Auth identities and private Storage.
- Production still contains the old attachment deletion policy; Q87 has only been applied to QA.
- Production export/restore access through the current local session; the Supabase CLI is not authenticated and `pg_dump` is unavailable here.
- Production schema/Auth/Edge Function parity or any production migration/deployment.
- Final tutoring schedule, class rosters, approved Drive folders, course content and attendance operation.
