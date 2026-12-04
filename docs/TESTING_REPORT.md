# DLI-ONLINE testing report

## Latest submitted revision

Application code tested at `2b96356788a6b087c05e7f2d573ab767ce3052b4`. Documentation snapshot `368c856` was checked by GitHub on 2026-12-04; subsequent branch updates remain documentation-only.

| Check | Result | Evidence and limit |
|---|---|---|
| `Cloudflare Pages: dli-platform-qa` | Passed | GitHub check 145078965716 deployed QA preview `https://codex-q82-class-course-outli.dli-platform-qa.pages.dev` for `368c856`. Read-only `/academics` redirected to sign-in; no console warnings/errors. Not production deployment. |
| `TypeScript, source guards and browser bundle` | Passed | GitHub run 47343822541 on `368c856`. CI covers static/type/build/security source guards; it does not prove live role isolation. |
| `npm run typecheck` | Passed locally on exact PR head | Static TypeScript only; not runtime role acceptance. |
| `npm run build` | Passed locally on exact PR head | Vite build transformed 2,228 modules; browser artifact scan inspected 79 files. Reports migration source integrity but not live DB drift or restore. |
| Focused source checks | Passed locally on exact PR head | Role matrix (26 cases / 28 guarded routes), manual payments, tutor payout, recovery-bundle and migration-integrity self-tests, Q5 safety, official branding, Q76 quizzes, Q78 meetings, Q72 UI and Q73 metadata (36 pages). |
| `scripts/verify-codebase-consolidation.mjs` | Not run successfully | The guessed filename did not exist on Q82. Q74 PR supplies it on its own branch. This was a command/path mismatch, not a product test failure. |

Prior recovery noted migration checks explicitly do not verify production drift or a backup restore. Q74’s own PR reports a passing no-deploy GitHub Actions run, including typecheck/build and existing source checks; it cautions that authenticated staging review is still required.

## Local verification for this register

Local commands below ran against app code head `2b96356`; `368c856` changed documentation only. GitHub source validation and the QA branch-preview check then passed on `368c856`. Documentation content is not included in the browser bundle. No test result is inferred from a green PR check if it was not executed at the revision being reported.

## Not verified

- Live RLS/API/storage permissions for each of the five roles.
- Authenticated mobile/tablet browser acceptance.
- Cross-class/course-offering learning access and isolation.
- Full backup restoration of schema, rows, Auth identities and private Storage.
- Q83 migration execution against production schema.
- Tutor payment timing/class definition, final schedules, content or attendance operation.
- Authenticated user accounts, database-policy integration tests, real-device tests and production restore tests; these require authorized accounts/environments and records.
