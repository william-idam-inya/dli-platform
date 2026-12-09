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

- The continuation worktree is `codex/q82-class-course-outlines` with latest application/migration code at `c6c458494511eee03e6fb6ee861daae37fccd47e` on open [PR #130](https://github.com/william-idam-inya/dli-platform/pull/130).
- A separate `feature/stage-q75-dli-online-comprehensive-tutorial` worktree remains at `40786cf`; it was not modified.
- PR #130 is open. Existing GitHub validation run #1968 passed for implementation commit `c6c4584`, and QA preview `https://fb921f50.dli-platform-qa.pages.dev` renders the branded sign-in page. A previous mobile review measured 390 × 844 without horizontal overflow. Authenticated role workspaces remain unverified. It is not deployed to production.
- Production Pages last served commit `3516fbd42bbe27f8b2b3c2fd682e757dab7e24f8` on 2026-11-26. Production Supabase has Q82 schema, not Q83.

## Product decisions that must remain configurable or unresolved

The original Q75 directive specified a ₦7,000 monthly student fee and tutor compensation of ₦5,000 per class plus a ₦2,000 monthly data allowance. The owner superseded those fixed rates on 2026-12-09: current prices and compensation must be entered explicitly for each programme, with no platform-wide default. The Q75 values remain historical only. Its schedule proposal, activity rotation, shared/separate subject tracks and tutor assessment requirements remain in [the Q75 tutorial record](q75-dli-online-comprehensive-tutorial-20261126.md).

Q75 explicitly leaves the definition of “one class taught”, payment timing, subject allocation hours, final schedule, separate meeting links, session staffing, published content and LIVEBOARD assessment setup unresolved. Do not turn proposals into defaults or payroll rules. Paid admission remains closed until the authorised operational review is complete.

## Start here

Read [the recovery report](PROJECT_RECOVERY_REPORT.md), then [outstanding tasks](OUTSTANDING_TASKS.md), [requirements](MASTER_REQUIREMENTS.md), and [deployment status](DEPLOYMENT_STATUS.md). Existing Stage and Q-series records remain the detailed historical source; this register summarizes their current verified status.
