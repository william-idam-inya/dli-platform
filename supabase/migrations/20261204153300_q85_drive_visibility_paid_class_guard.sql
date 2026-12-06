-- Q85: make Drive links follow the same free-demo and paid-class visibility
-- rules as the protected teaching-class directory.
create or replace function private.can_read_class_drive_folder(p_class_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$
  select case
    when private.current_role() in (
      'owner'::public.dli_role,'admin'::public.dli_role,
      'assistant_admin'::public.dli_role
    ) then exists(
      select 1 from public.teaching_classes c where c.id=p_class_id
    )
    else exists(
      select 1 from public.teaching_classes c
      where c.id=p_class_id and c.state='published'
        and (
          (private.current_role()='tutor'::public.dli_role and (
            c.tutor_id=(select auth.uid()) or exists(
              select 1 from public.dli_class_co_tutors ct
              where ct.class_id=c.id and ct.tutor_id=(select auth.uid()) and ct.is_active
            )
          ))
          or (private.current_role()='student'::public.dli_role and (
            c.class_type='free_demo' or (
              private.dli_is_paid((select auth.uid())) and exists(
                select 1 from public.teaching_class_members m
                where m.class_id=c.id and m.student_id=(select auth.uid()) and m.is_active
              )
            )
          ))
        )
    )
  end;
$$;
