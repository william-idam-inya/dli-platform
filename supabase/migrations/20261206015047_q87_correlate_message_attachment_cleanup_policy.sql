-- Q87: correlate attachment cleanup with the file row being deleted.
-- The original predicate resolved the unqualified id to the inner message row.
alter policy dli_direct_files_remove_unlinked
on public.dli_direct_files
using (
 uploader_id = (select auth.uid())
 and not exists (
  select 1
  from public.dli_direct_messages as message
  where message.file_id = dli_direct_files.id
 )
);
