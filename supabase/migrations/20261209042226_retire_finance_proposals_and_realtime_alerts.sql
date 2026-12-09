-- Retire proposal submission and review through the app while retaining audit history.
drop policy if exists finance_policy_proposals_insert_scoped on public.finance_policy_proposals;
drop policy if exists finance_reviews_write_scoped on public.finance_proposal_reviews;
revoke all on table public.finance_policy_proposals, public.finance_proposal_reviews
  from public, anon, authenticated;
-- The original migrations granted column-scoped INSERT separately from table privileges.
revoke insert (proposal_type, title, rationale, proposed_amount, currency)
  on public.finance_policy_proposals from authenticated;
revoke insert (proposal_id, review_action, note)
  on public.finance_proposal_reviews from authenticated;

-- Realtime uses the same row-level SELECT policies as the existing scoped reads.
do $$
declare
  table_name text;
begin
  if not exists (select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime') then
    return;
  end if;
  foreach table_name in array array['in_app_announcements', 'dli_enrollment_requests', 'dli_manual_tutor_payments'] loop
    if not exists (
      select 1 from pg_catalog.pg_publication_tables p
      where p.pubname = 'supabase_realtime' and p.schemaname = 'public' and p.tablename = table_name
    ) then
      execute format('alter publication supabase_realtime add table public.%I', table_name);
    end if;
  end loop;
end;
$$;
