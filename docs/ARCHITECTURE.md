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

- **Identity and roles:** profiles, authorized-user records and one Student role alongside Owner/Admin/Assistant Admin/Tutor. A row in `dli_student_entitlements` grants the Student workspace after approval. Before approval, a Student can reach profile setup and the plan/payment workflow only.
- **Academic structure:** cohorts/course offerings and teaching classes remain separate records connected by `teaching_classes.offering_id` (Q10). Q34 publishes approved student rosters and tutor assignments to both models in one transaction. Free Demo/Scholars Club is retired from the active product; historical rows remain for audit and are excluded from learner access. Q88 narrows archive cleanup to offerings linked to that class group. Q89 enforces complete, unique cohort-course coverage inside the class-save RPC. Issue #36 remains open for authenticated end-to-end and cross-role acceptance, not for a missing schema relationship.
- **Learning:** scheduled subject classes route to externally managed Google Drive folders. Q84 removes lesson-file/course-outline uploads, assignment submissions and the internal gradebook UI while retaining historical records. Quizzes and attendance remain separate protected areas. Drive URLs are in `dli_class_drive_folders`, scoped through the class row and checked against approved Student access and active membership by `private.can_read_class_drive_folder`.
- **Search:** Q64 infrastructure and the `GlobalSearch.tsx`/`SearchBarWithMediaScope.tsx` components are mounted as a sidebar utility on desktop and in the mobile navigation drawer. The selector discovers media scopes and searches the role-visible `platform_media_index`; sensitive finance and identity-proof sources are excluded. Source guards cover query scoping and private-file handling, while populated multi-role search, secure previews and performance still need authenticated QA fixtures.
- **Payments and tutor compensation:** manual student payment evidence and review; manual tutor bank-transfer/receipt workflow. No automatic confirmation or payout is current policy.
- **Meetings and communication:** Q83 retains meeting records and role-gated Google Meet scheduling while moving invitations and outbound reminders to owner-managed WhatsApp. The app polls attendee-visible meetings and shows a local banner with a direct Meet link shortly before start. Direct messages retain their existing split-pane safety model. Q84 adds role-targeted broadcast channels over audited `in_app_announcements`; Founder publication remains independent of draft authorship. Urgent published broadcasts feed the shell ticker.

## Styling and UI composition

The shared shell is `AppShell.tsx` with a role-filtered sidebar and compact title/profile/notification header. A Student without an approved access grant is routed to profile setup or Student Plans; global search, class reminders and other workspace routes remain unavailable until access is granted. `editorial-platform.css` provides one Student canvas palette alongside the staff role themes. Migration `20261208071534_student_only_paid_access.sql` is applied to production; the frontend release is pending.

The current Q82 source still contains browser-native `window.confirm`/`window.prompt` calls. Q74 adds an accessible queue over existing `ConfirmDialog`; preserve cancellation semantics and clear warnings when porting.

## Build and validation flow

- Production Pages build command: `npm ci && npm run build:release`.
- `build:release` validates environment configuration and runs TypeScript/Vite build.
- `prebuild` includes AI compliance, migration integrity, pricing safeguards, Q75 requirements, Q76 quiz workflow, Q50/call retirement and Q78 meeting checks.
- `postbuild` scans generated browser artifacts. This cannot establish privacy or role behavior at runtime.
- GitHub `DLI validation` runs typecheck/build/source guards and has no deploy step; a separate Cloudflare Pages check reports QA preview status.

## Environment separation

Development Supabase is `pbepbcdkrdqnepvcwtyw`; production is `thoinmwqxmqxrnywjuxq`. Each is `ACTIVE_HEALTHY`, but migration timestamps and some tables/functions differ. Q83–Q86 are applied only to development/QA. Q86 revokes API execution on the retained legacy RealtimeKit access RPCs; the function objects and data remain. Production is unchanged; do not infer parity from the development migration list. Compare migration names/schema and review production-only Q81 plus the full backup/restore gate before any production change.
