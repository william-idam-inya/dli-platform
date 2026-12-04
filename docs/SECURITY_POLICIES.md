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
| Security Advisor warnings on production | Supabase advisor: leaked-password protection disabled; authenticated execution allowed for `dli_register_push_subscription(...)` and legacy `dli_schedule_conference(...)`. | Review exact function authorization and business need. Do not revoke blindly or change Auth through an unsupported control. Q83 does not automatically prove these functions were removed. |
| Additional SECURITY DEFINER functions on development | Advisor lists seven authenticated functions, including experimental RealtimeKit, Paystack and utility functions. | Inspect each function’s checks/grants and active caller before changing. Keep development and production differences explicit. |
| Direct-message attachment deletion policy | [Issue #31](https://github.com/william-idam-inya/dli-platform/issues/31) reports `m.file_id = id` resolving to `m.file_id = m.id`, not the outer attachment row. Trigger and FK are defense in depth. | Open; correct via new migration after staging tests; do not rewrite immutable source migration. |
| Class/offering membership split | [Issue #36](https://github.com/william-idam-inya/dli-platform/issues/36). | Release-blocking authorization and academic-integrity gap; see acceptance in [requirements](MASTER_REQUIREMENTS.md). |
| Development recovery redirect | [Issue #44](https://github.com/william-idam-inya/dli-platform/issues/44) reports a localhost redirect in a development recovery email. | Dashboard URL/template configuration and a private account flow are required; current connected management tool does not expose them. Production Auth must stay unchanged. |
| Full backup and restore | [Issue #28](https://github.com/william-idam-inya/dli-platform/issues/28); 13 objects exist in private R2, but full Auth/schema/migration-history and restore evidence are missing. | Production migration/release remains gated. |

## Testing boundary

The static role matrix checks 26 cases and 28 guarded routes. It does not verify live RLS, storage access, cross-student isolation, revocation, or actual Tutor/Student workflows. A release acceptance plan must use authorized synthetic accounts and test both allowed and denied behavior at API/database and browser layers.
