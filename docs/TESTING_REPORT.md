# DLI-ONLINE testing report

## Q82 / Q89 QA candidate

Branch: `codex/q82-class-course-outlines`, continuing PR #130. Frontend commit `c6c458494511eee03e6fb6ee861daae37fccd47e` passed existing GitHub validation run #1968. Q88 follow-up commit `65999545d93259dafa0b93f4dcb549236fbd189e` passed run #1970. Q89 is applied only to the existing QA project; hosted no-deploy validation run #1973 passed for commit `04ad228bffeef51c71062b81c3859ca67c9a9289`. The latest workspace cleanup commit `06484d183850009ce5dec8723e8945a8ba3df82d` passed hosted validation run #1979 and deployed to [the latest QA preview](https://f1f5dfdf.dli-platform-qa.pages.dev). Production has not been deployed or migrated.

| Check | Result | Evidence and limit |
|---|---|---|
| `npm run build` | Passed in existing hosted workflow | Run #1979 installed locked dependencies, ran TypeScript, built and scanned the browser bundle, and completed configured source guards for commit `06484d1`. No new project or separate local test suite was created or run for this update. |
| Q82 dialog guard and UI regression checks | Passed | `check:q82-confirmation-dialogs`, `check:q84-editorial-overhaul`, `check:q33-unified-classes`, `check:q39-messages-mobile`, `check:q48-header-overlap`, `check:q49-mobile-overlays`, `check:calling-disabled` and `check:q25-operational-hardening` passed. |
| GitHub `TypeScript, source guards and browser bundle` | Passed | Hosted validation run #1979 passed for `06484d1`, including migration-integrity, TypeScript, Vite build, artifact checks and the production-release blocking gate. |
| Cloudflare Pages `dli-platform-qa` | Passed | Commit `06484d1` is available at `f1f5dfdf.dli-platform-qa.pages.dev`; the public sign-in screen rendered. |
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

The `c631689` preview rendered the branded sign-in page at desktop size and at a 390 × 844 mobile viewport; the mobile document and body widths both measured 390px, with no horizontal overflow. The latest `06484d1` preview also renders the sign-in page. An aggregate-only check of development/QA found one active linked Owner, Admin, Tutor and Student account; no Assistant Admin account or paid entitlement; and zero teaching classes, memberships, Drive links, broadcasts or external Meet records. No QA credentials were available, and none were entered. This confirms QA delivery and the public sign-in surface only, not authenticated role dashboards or populated workflows. Production remains unchanged.

## Not verified

- Authenticated Founder, Admin, Assistant Admin, Tutor, Free Student and Paid Student acceptance.
- Seeded QA fixtures or authorized test identities for all six role views; current development data has no class or communication records. Quiz and lesson materials must be validated through configured Drive folders, not an in-app quiz-submission screen.
- Live positive/negative RLS checks for class Drive links, broadcasts and cross-class access using authorized accounts.
- Full desktop/tablet/mobile browser review of authenticated workspaces and real-device accessibility.
- Full backup restoration of schema, rows, Auth identities and private Storage.
- Production still contains the old attachment deletion policy; Q87 has only been applied to QA.
- Production export/restore access through the current local session; the Supabase CLI is not authenticated and `pg_dump` is unavailable here.
- Production schema/Auth/Edge Function parity or any production migration/deployment.
- Final tutoring schedule, class rosters, approved Drive folders, course content and attendance operation.
