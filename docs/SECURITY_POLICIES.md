# DLI-ONLINE security and access policies

## Required security model

- Enforce all record access in Postgres RLS and trusted server/Edge Function code. Client route/navigation permission checks are not security boundaries.
- Preserve Owner, Admin, Assistant Admin, Tutor and Student role separation. Tutor records must be scoped to assigned students/classes; student profiles and private media must remain scoped to authorized relationships.
- Private objects must remain private. Search previews use authorized source access; do not turn private file identifiers into public URLs. Q64 excludes finance and identity-proof media.
- Keep service-role credentials, database secrets, model API keys and VAPID private keys out of browser bundles, logs and documentation. The bundle scanner is a source safeguard, not proof that secrets can never leak.
- Keep paid enrolment closed until manual operational approval. Never treat payment evidence as payment confirmation; tutor bank transfer needs separate tutor receipt confirmation. No automatic payout or Paystack cutover is current policy.
- Q83 meeting distribution is owner-managed WhatsApp. Do not restore in-app calling or automatic meeting notifications without a new reviewed requirement.
- Do not create real accounts, send invitations or messages, perform payments, or use real student data for acceptance tests.

## Current review findings

| Finding | Evidence | Status and action |
|---|---|---|
| Security issue list on production | Supabase reports leaked-password protection disabled and authenticated execution allowed for `dli_register_push_subscription(...)` and legacy `dli_schedule_conference(...)`. | The push-registration RPC remains part of the active browser workflow. Q83–Q87 are not applied to production; review the production migration and restore gates before changing its legacy call permissions. |
| SECURITY DEFINER functions on development | After Q86, Supabase reports five authenticated functions: `dli_log_profile_view`, `dli_media_issue_turn`, `dli_paystack_plan_catalogue`, `dli_register_push_subscription` and `dli_reserve_geocode_slot`. The retired `dli_dev_realtimekit_access` is no longer included. | Q86 revokes `PUBLIC`, `anon`, `authenticated` and `service_role` execution on the retained development/production RealtimeKit access functions. A read-only privilege query confirmed all three API roles are denied in development. Review remaining intentional function access without revoking active callers blindly. |
| Direct-message attachment deletion policy | [Issue #31](https://github.com/william-idam-inya/dli-platform/issues/31) reported `m.file_id = id` resolving to `m.file_id = m.id`, not the outer attachment row. Trigger and FK are defense in depth. | Q87 is applied to QA; `pg_policies` read-back confirms the outer-row correlation and uploader restriction. Production still has the original uncorrelated predicate. Keep open pending behavior verification, advisor review and recovery-gated production migration. |
| Class/offering membership split | [Issue #36](https://github.com/william-idam-inya/dli-platform/issues/36). | Q10 maps each paid teaching class to one offering; Q34 writes tutor/student memberships to both models in the same transaction. Q88 scopes archive revocation to the archived class group; Q89 enforces full cohort-course coverage in the protected save RPC. Q88/Q89 are QA-only. Keep open for authenticated positive/negative RLS acceptance; see [requirements](MASTER_REQUIREMENTS.md). |
| Development recovery redirect | [Issue #44](https://github.com/william-idam-inya/dli-platform/issues/44) reports a localhost redirect in a development recovery email. | Dashboard URL/template configuration and a private account flow are required; current connected management tool does not expose them. Production Auth must stay unchanged. |
| Full backup and restore | [Issue #28](https://github.com/william-idam-inya/dli-platform/issues/28); 13 objects exist in private R2, but full Auth/schema/migration-history and restore evidence are missing. | Production migration/release remains gated. |

## Testing boundary

The static role matrix checks 26 cases and 27 guarded routes. It does not verify live RLS, storage access, cross-student isolation, revocation, or actual Tutor/Student workflows. A release acceptance plan must use authorized synthetic accounts and test both allowed and denied behavior at API/database and browser layers.
