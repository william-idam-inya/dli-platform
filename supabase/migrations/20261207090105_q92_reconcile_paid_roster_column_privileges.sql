-- DLI Q92: allow the SECURITY INVOKER Admin roster-reconcile RPC to write
-- only the columns it needs. Existing RLS policies remain the row boundary.

grant insert (offering_id, student_id, is_active, enrolled_by)
  on public.student_enrolments to authenticated;

grant update (is_active, enrolled_by)
  on public.student_enrolments to authenticated;
