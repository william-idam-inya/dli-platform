# DLI-ONLINE testing report

## Q82 / Q89 QA candidate

Branch: `codex/q82-class-course-outlines`, continuing PR #130. Frontend commit `c6c458494511eee03e6fb6ee861daae37fccd47e` passed run #1968; Q88 passed #1970; Q89 passed #1973; workspace cleanup `06484d1` passed #1979. The mobile drawer follow-up `5e5fdb0c2347664f3ffdc0e72e62de6641714f85` passed GitHub validation run #1981 and deployed to [the latest QA preview](https://e1c21b7b.dli-platform-qa.pages.dev) and its [Q82 branch alias](https://codex-q82-class-course-outli.dli-platform-qa.pages.dev). Production has not been deployed or migrated.

| Check | Result | Evidence and limit |
|---|---|---|
| `npm run build` | Passed locally and in hosted workflow | The local production build passed; run #1981 installed locked dependencies, ran TypeScript, built and scanned the browser bundle, and completed configured source guards for commit `5e5fdb0`. No new test suite was added. |
| Q82 dialog guard and UI regression checks | Passed | `check:q82-confirmation-dialogs`, `check:q84-editorial-overhaul`, `check:q33-unified-classes`, `check:q39-messages-mobile`, `check:q48-header-overlap`, `check:q49-mobile-overlays`, `check:calling-disabled` and `check:q25-operational-hardening` passed. |
| GitHub `TypeScript, source guards and browser bundle` | Passed | Hosted validation run #1981 passed for `5e5fdb0`, including migration-integrity, TypeScript, Vite build, artifact checks and the production-release blocking gate. |
| Cloudflare Pages `dli-platform-qa` | Passed | Commit `5e5fdb0` is available at `e1c21b7b.dli-platform-qa.pages.dev` and the Q82 branch alias; the QA sign-in screen rendered. |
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

The `c631689` sign-in page rendered at desktop and 390 × 844 with no horizontal overflow. On the `b1ec03aa` preview, an existing authenticated Admin session showed the redesigned dashboard and reproduced a recovery-screen crash when opening the mobile navigation drawer. The fix in `5e5fdb0` is deployed at `e1c21b7b` and the stable Q82 branch alias. Those fresh origins show the QA sign-in screen and do not inherit the old preview's session, so the fixed drawer has not yet had an authenticated post-deploy retest. No credentials were entered. QA lacks `dli_tutor_bank_accounts` and `dli_tutor_payout_proofs`, while production has both. QA also has one revoked `finance_officer` record; Q24 deliberately refuses to retire the role while any such record remains, even when revoked. No account identity was read and no role or schema was changed. This explains the QA Finance load message; the guard must be resolved through a reviewed migration path. Development/QA has no Assistant Admin account or paid entitlement and no teaching classes, memberships, Drive links, broadcasts or external Meet records. Production remains unchanged.

## Not verified

- Authenticated Founder, Assistant Admin, Tutor, Free Student and Paid Student acceptance; authenticated post-deploy Admin mobile drawer retest.
- Seeded QA fixtures or authorized test identities for all six role views; current development data has no class or communication records. Quiz and lesson materials must be validated through configured Drive folders, not an in-app quiz-submission screen.
- Live positive/negative RLS checks for class Drive links, broadcasts and cross-class access using authorized accounts.
- Full desktop/tablet/mobile browser review of all authenticated workspaces and real-device accessibility; the Admin dashboard was visually reviewed on the prior QA preview only.
- Full backup restoration of schema, rows, Auth identities and private Storage.
- Production still contains the old attachment deletion policy; Q87 has only been applied to QA.
- Production export/restore access through the current local session; the Supabase CLI is not authenticated and `pg_dump` is unavailable here.
- Production schema/Auth/Edge Function parity or any production migration/deployment.
- Final tutoring schedule, class rosters, approved Drive folders, course content and attendance operation.
