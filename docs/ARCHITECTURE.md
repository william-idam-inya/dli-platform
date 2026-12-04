# DLI-ONLINE architecture

## Runtime and trust boundaries

```text
Browser (React / TypeScript / Vite)
  ├─ route composition: src/App.tsx
  ├─ shared responsive shell: src/components/AppShell.tsx
  ├─ client permissions/navigation: src/auth/permissions.ts, src/data/navigation.ts
  └─ Supabase client: src/lib and src/integrations
       ├─ Auth session and user identity
       ├─ Postgres tables, RPCs and RLS policies
       ├─ private Storage buckets and signed access
       └─ Edge Functions for trusted operations

Cloudflare Pages serves the static frontend; Cloudflare R2 stores private recovery objects.
```

Client route guards improve navigation but do not replace Postgres RLS or trusted Edge Function checks. Source guards are static evidence, not proof of runtime authorization.

## Main product domains

- **Identity and roles:** profiles, authorized-user records, Owner/Admin/Assistant Admin/Tutor/Student roles and free/paid student entitlement.
- **Academic structure:** programs/cohorts/course offerings and curriculum coexist with a separate teaching-class/membership model. Issue #36 records the missing authoritative mapping between them.
- **Learning:** lesson resources, course outlines, assignments/submissions, quizzes and attendance. Access must be based on the relevant role, offering/class and entitlement.
- **Search:** `GlobalSearch.tsx` delegates to `SearchBarWithMediaScope.tsx`; Q64 uses `platform_media_index` plus paginated SQL functions. The view excludes sensitive finance and identity-proof sources and depends on source-level RLS.
- **Payments and tutor compensation:** manual student payment evidence and review; manual tutor bank-transfer/receipt workflow. No automatic confirmation or payout is current policy.
- **Meetings and communication:** Q82 retires in-app calling. Q83 retains meeting records and role-gated scheduling while moving meeting-detail distribution to owner-managed WhatsApp and disabling browser-facing notices/reminders. Existing messaging remains separate from group chat/offline push proposals.

## Styling and UI composition

Q82 imports `styles.css`, `design-system.css`, `academic-pro.css`, `reference-shell.css`, `sidebar-navigation-fix.css`, `q36-workspace-theme.css`, `q45-shell.css`, `mobile-overlay-resilience.css`, `global-page-header-cleanup.css`, `TopbarUtilityDropdown.css`, `compact-sidebar-welcome.css` and `redesign.css`. The imports have historically intentional precedence; Q74 proposes replacing legacy layers with `app-shell.css`. Q74 cannot be blindly merged because its branch conflicts with newer shell and page implementations.

The current Q82 source still contains browser-native `window.confirm`/`window.prompt` calls. Q74 adds an accessible queue over existing `ConfirmDialog`; preserve cancellation semantics and clear warnings when porting.

## Build and validation flow

- Production Pages build command: `npm ci && npm run build:release`.
- `build:release` validates environment configuration and runs TypeScript/Vite build.
- `prebuild` includes AI compliance, migration integrity, pricing safeguards, Q75 requirements, Q76 quiz workflow, Q50/call retirement and Q78 meeting checks.
- `postbuild` scans generated browser artifacts. This cannot establish privacy or role behavior at runtime.
- GitHub `DLI validation` runs typecheck/build/source guards and has no deploy step; a separate Cloudflare Pages check reports QA preview status.

## Environment separation

Development Supabase is `pbepbcdkrdqnepvcwtyw`; production is `thoinmwqxmqxrnywjuxq`. Each is `ACTIVE_HEALTHY`, but migration timestamps and some tables/functions differ. Never infer drift from timestamps alone. Compare migration names/schema and review production-only Q81 before applying future changes. Q83 is staged in the Q82 branch only.
