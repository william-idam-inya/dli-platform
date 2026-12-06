-- Q86: keep retired in-app RealtimeKit access endpoints unavailable through
-- the browser API in both environments. Preserve the functions and all data
-- so migration history and any authorised administrative investigation stay intact.
do $retire_legacy_realtimekit_access$
declare routine_signature regprocedure;
declare routine_name text;
begin
  foreach routine_name in array array[
    'public.dli_dev_realtimekit_access(uuid)',
    'public.dli_prod_realtimekit_access(uuid)'
  ] loop
    routine_signature:=to_regprocedure(routine_name);
    if routine_signature is not null then
      execute format(
        'revoke all on function %s from public,anon,authenticated,service_role',
        routine_signature
      );
    end if;
  end loop;
end
$retire_legacy_realtimekit_access$;
