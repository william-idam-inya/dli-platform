-- DLI Q91: restore the narrow UPDATE privilege required by the Q10 link RPC.
-- The existing RLS policy includes Assistant Admin for other class fields;
-- this trigger preserves that workflow while reserving offering links to Admin.

create function private.dli_enforce_admin_teaching_offering_link()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.offering_id is null
     and new.offering_id is not null
     and private.current_role() is distinct from 'admin'::public.dli_role then
    raise exception 'Only an authorised Admin can connect class and offering'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function private.dli_enforce_admin_teaching_offering_link()
  from public, anon, authenticated;

create trigger teaching_offering_link_admin_guard
  before update of offering_id on public.teaching_classes
  for each row execute function private.dli_enforce_admin_teaching_offering_link();

-- The security-invoker Q10 RPC updates only this column. RLS still limits the
-- affected row, and the trigger above narrows linking from Admin/Assistant
-- Admin to Admin only.
grant update (offering_id) on public.teaching_classes to authenticated;
