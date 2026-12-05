# DLI-ONLINE testing report

## Q82 / Q85 QA candidate

Branch: `codex/q82-class-course-outlines`, continuing PR #130. The verified app code is at `dfc5130584b3e3ee4e6f125b5a7c5d3978cf4c89`. QA is deployed at [the immutable build preview](https://5fe44d07.dli-platform-qa.pages.dev) and [the branch preview](https://codex-q82-class-course-outli.dli-platform-qa.pages.dev). The source and schema are development/QA only; production has not been deployed or migrated.

| Check | Result | Evidence and limit |
|---|---|---|
| `npm run build` | Passed | Latest local build completed after retiring the in-app quiz submission screen, removing the unmounted assignment workspace, and updating programme copy to route lesson/assignment guidance through Drive; TypeScript and Vite transformed 2,220 modules. Prebuild source guards passed. Postbuild scanned 77 browser artifacts with no detected secret or direct model API signatures. |
| Q82 dialog guard and UI regression checks | Passed | `check:q82-confirmation-dialogs`, `check:q84-editorial-overhaul`, `check:q33-unified-classes`, `check:q39-messages-mobile`, `check:q48-header-overlap`, `check:q49-mobile-overlays`, `check:calling-disabled` and `check:q25-operational-hardening` passed. |
| GitHub `TypeScript, source guards and browser bundle` | Passed | Hosted validation completed for `dfc5130`, including the Q82 shared-dialog guard, Q33 retired-page guard, Q76 data-integrity guard, TypeScript, Vite build, artifact checks and production-release blocking gate. |
| Cloudflare Pages `dli-platform-qa` | Passed | QA deployment completed for `dfc5130`; immutable preview is `5fe44d07.dli-platform-qa.pages.dev`. |
| Q25 operational hardening guard | Passed | Updated the stale assertion to verify the current direct-click browser permission handler and the explicit no-offline-background-service disclosure. The guard and the complete hosted workflow now pass. |
| `npm run check:role-matrix` | Passed | 26 role cases and 27 guarded routes. This is a source-level matrix, not live RLS impersonation. |
| `npm run check:q31-sidebar-navigation` | Passed | One canonical sidebar; no duplicate header search/message shortcuts; old route redirects retained. |
| `node scripts/verify-q35-global-focus-roles-realtime.mjs` | Passed | Role, learning/finance safeguards, and retired conferencing route checks. |
| `npm run check:q38-classes-mobile` / `check:q39-messages-mobile` | Passed | Existing class and direct-message mobile source contracts remain satisfied. |
| `npm run check:q48-header-overlap` / `check:q49-mobile-overlays` | Passed | Compact title/profile/notification header, persistent ticker, responsive geometry, drawer focus and private-evidence overlays verified at source level. |
| `npm run check:q50-prod-realtimekit` / `npm run check:q78-external-meetings` | Passed | No in-app media surface or outbound meeting-notification path; local attendee-visible Meet reminder remains read-only UI. |
| `node scripts/verify-q65-compact-topbar.mjs` / `npm run check:q84-editorial-overhaul` / `npm run check:q76-gemini-quizzes` | Passed | Role themes, minimal header, Drive routing, paid/free visibility, broadcasts, reminder, retired in-app quiz UI, retained Q76 tables/RLS migration and removal of deprecated LMS UI are guarded. |
| `npm run check:migration-integrity` | Passed | 136 reviewed SQL files match the pinned manifest. This checks repository file integrity only; it does not prove production parity or restore readiness. |
| Development Supabase migration state | Passed | Q83–Q85 recorded on `pbepbcdkrdqnepvcwtyw`; Drive-folder RLS is enabled, authenticated grants are column-limited, anonymous access is false, and the private helper is not executable by `anon`. |

## QA visual review

The latest deployed preview rendered the branded sign-in page at desktop size; the earlier candidate was also checked at a 390 × 844 mobile viewport, where the card and controls fit without horizontal overflow. The current sign-in screen was visually reviewed and has no displayed login error. An aggregate-only check of development/QA found one active linked Owner, Admin, Tutor and Student account; no Assistant Admin account or paid entitlement; and zero teaching classes, memberships, Drive links, broadcasts or external Meet records. No QA credentials were available, and none were entered. This confirms the QA build and sign-in surface only, not authenticated role dashboards or populated workflows. No personal account details were added to this report. Production remains unchanged.

## Not verified

- Authenticated Founder, Admin, Assistant Admin, Tutor, Free Student and Paid Student acceptance.
- Seeded QA fixtures or authorized test identities for all six role views; current development data has no class or communication records. Quiz and lesson materials must be validated through configured Drive folders, not an in-app quiz-submission screen.
- Live positive/negative RLS checks for class Drive links, broadcasts and cross-class access using authorized accounts.
- Full desktop/tablet/mobile browser review of authenticated workspaces and real-device accessibility.
- Full backup restoration of schema, rows, Auth identities and private Storage.
- Production schema/Auth/Edge Function parity or any production migration/deployment.
- Final tutoring schedule, class rosters, approved Drive folders, course content and attendance operation.
