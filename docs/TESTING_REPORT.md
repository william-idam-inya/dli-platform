# DLI-ONLINE testing report

## Q85 local candidate

Branch: `codex/q82-class-course-outlines`, continuing PR #130. The Q85 source is a development/QA candidate; it has not been deployed to production.

| Check | Result | Evidence and limit |
|---|---|---|
| `npm run build` | Passed | TypeScript and Vite completed; 2,218 modules transformed. Prebuild ran AI, migration-integrity, pricing, Q75, Q76, Q50, calling-retirement, Q78 and Q84/Q85 source guards. Postbuild scanned 81 browser artifacts. |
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

Pending the current PR branch build. Previous QA previews redirected unauthenticated routes to sign-in; no credentials were entered. Production remains unchanged.

## Not verified

- Authenticated Founder, Admin, Assistant Admin, Tutor, Free Student and Paid Student acceptance.
- Live positive/negative RLS checks for class Drive links, broadcasts and cross-class access using authorized accounts.
- Full desktop/tablet/mobile browser review of every workspace and real-device accessibility.
- Full backup restoration of schema, rows, Auth identities and private Storage.
- Production schema/Auth/Edge Function parity or any production migration/deployment.
- Final tutoring schedule, class rosters, approved Drive folders, course content and attendance operation.
