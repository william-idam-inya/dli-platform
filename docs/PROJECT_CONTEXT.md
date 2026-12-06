# DLI-ONLINE project context

Last recovered: 2026-12-06 (Africa/Lagos). The repository is the technical source of truth; this register records verified state and keeps product decisions separate from implementation assumptions.

## Identity and environments

- Product: Detailed Learning Institute (DLI-ONLINE)
- Repository: [william-idam-inya/dli-platform](https://github.com/william-idam-inya/dli-platform)
- Production UI: <https://dli-platform-prod.pages.dev/academics>
- Stack: React, TypeScript, Vite; Supabase Auth/Postgres/Storage/Edge Functions; Cloudflare Pages and R2.
- Timezone for programme scheduling: Africa/Lagos (WAT).
- Roles in the application: Owner, Admin, Assistant Admin, Tutor, Student. Student access has free and paid entitlements.
- Supabase projects: development `pbepbcdkrdqnepvcwtyw`; production `thoinmwqxmqxrnywjuxq`.
- Cloudflare Pages production project: `dli-platform-prod`, production branch `main`.

## Active source state

- The continuation worktree is `codex/q82-class-course-outlines` with latest application/migration code at `1602bed054b2bf3646554424777ff9dc1288a672` on open [PR #130](https://github.com/william-idam-inya/dli-platform/pull/130).
- A separate `feature/stage-q75-dli-online-comprehensive-tutorial` worktree remains at `40786cf`; it was not modified.
- PR #130 is open. GitHub validation run `47592691529` and Cloudflare QA preview passed for application/migration commit `1602bed` on 2026-12-06; QA preview is `https://96034c22.dli-platform-qa.pages.dev`. The branded sign-in page rendered on desktop and at 390 × 844 with no horizontal overflow in the previous visual review. Authenticated role workspaces remain unverified. It is not deployed to production.
- Production Pages last served commit `3516fbd42bbe27f8b2b3c2fd682e757dab7e24f8` on 2026-11-26. Production Supabase has Q82 schema, not Q83.

## Product decisions that must remain configurable or unresolved

The Q75 directive establishes a ₦7,000 monthly comprehensive JAMB/WAEC/NECO access offer; tutor compensation reference of ₦5,000 per class taught plus ₦2,000 monthly data allowance; an intended start date of 2026-12-01; Tue/Wed/Fri 7–10 PM WAT sessions, a one-hour Friday assessment and free Saturday classes; shared English/Physics/Chemistry with separate Mathematics/Biology tracks; daily past-question video and five-question quiz rotation; and tutor theory/practical/LIVEBOARD assessment. These values and activities are recorded in [the Q75 tutorial record](q75-dli-online-comprehensive-tutorial-20261126.md).

Q75 explicitly leaves the definition of “one class taught”, payment timing, subject allocation hours, final schedule, separate meeting links, session staffing, published content and LIVEBOARD assessment setup unresolved. Do not turn proposals into defaults or payroll rules. Paid admission remains closed until the authorised operational review is complete.

## Start here

Read [the recovery report](PROJECT_RECOVERY_REPORT.md), then [outstanding tasks](OUTSTANDING_TASKS.md), [requirements](MASTER_REQUIREMENTS.md), and [deployment status](DEPLOYMENT_STATUS.md). Existing Stage and Q-series records remain the detailed historical source; this register summarizes their current verified status.
