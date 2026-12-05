# DLI-ONLINE testing report

## Q82 / Q85 QA candidate

Branch: `codex/q82-class-course-outlines`, continuing PR #130. The verified app code is at `7e791b75109858cfa87d41912e0a4104e0ff791f`. QA is deployed at [the immutable build preview](https://097f5fbc.dli-platform-qa.pages.dev) and [the branch preview](https://codex-q82-class-course-outli.dli-platform-qa.pages.dev). The source and schema are development/QA only; production has not been deployed or migrated.

| Check | Result | Evidence and limit |
|---|---|---|
| `npm run build` | Passed | TypeScript and Vite completed; 2,221 modules transformed. Prebuild ran AI, migration-integrity, pricing, Q75, Q76, Q50, calling-retirement, Q78 and Q84/Q85 source guards. Postbuild scanned 78 browser artifacts. |
| GitHub `DLI validation (no deploy)` | Passed | The complete hosted validation job passed for `7e791b7`, including source guards, TypeScript, Vite build, artifact checks and production-release blocking gate. |
| Cloudflare Pages `dli-platform-qa` | Passed | QA deployment completed for `7e791b7`; immutable preview is `097f5fbc.dli-platform-qa.pages.dev`. |
| Q25 operational hardening guard | Passed | Updated the stale assertion to verify the current direct-click browser permission handler and the explicit no-offline-background-service disclosure. The guard and the complete hosted workflow now pass. |
| `npm run check:role-matrix` | Passed | 26 role cases and 28 guarded routes. This is a source-level matrix, not live RLS impersonation. |
| `npm run check:q31-sidebar-navigation` | Passed | One canonical sidebar; no duplicate header search/message shortcuts; old route redirects retained. |
| `node scripts/verify-q35-global-focus-roles-realtime.mjs` | Passed | Role, learning/finance safeguards, and retired conferencing route checks. |
| `npm run check:q38-classes-mobile` / `check:q39-messages-mobile` | Passed | Existing class and direct-message mobile source contracts remain satisfied. |
| `npm run check:q48-header-overlap` / `check:q49-mobile-overlays` | Passed | Compact title/profile/notification header, persistent ticker, responsive geometry, drawer focus and private-evidence overlays verified at source level. |
| `npm run check:q50-prod-realtimekit` / `npm run check:q78-external-meetings` | Passed | No in-app media surface or outbound meeting-notification path; local attendee-visible Meet reminder remains read-only UI. |
| `node scripts/verify-q65-compact-topbar.mjs` / `npm run check:q84-editorial-overhaul` | Passed | Role themes, minimal header, Drive routing, paid/free visibility, broadcasts, reminder and removal of deprecated LMS UI are guarded. |
| `npm run check:migration-integrity` | Passed | 136 reviewed SQL files match the pinned manifest. This checks repository file integrity only; it does not prove production parity or restore readiness. |
| Development Supabase migration state | Passed | Q83–Q85 recorded on `pbepbcdkrdqnepvcwtyw`; Drive-folder RLS is enabled, authenticated grants are column-limited, anonymous access is false, and the private helper is not executable by `anon`. |

## QA visual review

The deployed preview rendered the branded sign-in page at desktop size and at a 390 × 844 mobile viewport. The compact card, labels, password control, sign-in action and QA account notice fit the mobile canvas without horizontal overflow. An aggregate-only check of development/QA found one active linked Owner, Admin, Tutor and Student account; no Assistant Admin account or paid entitlement; and zero teaching classes, memberships, Drive links, broadcasts or external Meet records. No QA credentials were available, and none were entered. This confirms the QA build and sign-in surface only, not authenticated role dashboards or populated workflows. No personal account details were added to this report. Production remains unchanged.

## Not verified

- Authenticated Founder, Admin, Assistant Admin, Tutor, Free Student and Paid Student acceptance.
- Seeded QA fixtures or authorized test identities for all six role views; current development data has no class or communication records.
- Live positive/negative RLS checks for class Drive links, broadcasts and cross-class access using authorized accounts.
- Full desktop/tablet/mobile browser review of authenticated workspaces and real-device accessibility.
- Full backup restoration of schema, rows, Auth identities and private Storage.
- Production schema/Auth/Edge Function parity or any production migration/deployment.
- Final tutoring schedule, class rosters, approved Drive folders, course content and attendance operation.
