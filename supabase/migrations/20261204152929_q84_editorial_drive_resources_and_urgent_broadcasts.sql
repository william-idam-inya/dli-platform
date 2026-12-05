-- Q84: class-scoped Google Drive routing and urgent in-app role channels.
-- Existing LMS records and message records are retained; this migration only
-- adds a protected link registry and an optional urgency flag.

create table public.dli_class_drive_folders (
  class_id uuid primary key references public.teaching_classes(id) on delete restrict,
  folder_url text not null default '' check (
    folder_url = '' or (
      char_length(folder_url) <= 2048
      and folder_url ~* '^https://drive[.]google[.]com/drive/(u/[0-9]+/)?folders/[A-Za-z0-9_-]+([/?#][A-Za-z0-9_=&%-]*)?$'
    )
  ),
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.dli_class_drive_folders is
  'One externally hosted Google Drive folder link per protected weekly subject class. DLI does not copy files or manage Drive sharing.';

alter table public.dli_class_drive_folders enable row level security;
revoke all on public.dli_class_drive_folders from public,anon,authenticated;
grant select on public.dli_class_drive_folders to authenticated;
grant insert(class_id,folder_url) on public.dli_class_drive_folders to authenticated;
grant update(folder_url) on public.dli_class_drive_folders to authenticated;

create function private.can_read_class_drive_folder(p_class_id uuid)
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
          or (private.current_role()='student'::public.dli_role and exists(
            select 1 from public.teaching_class_members m
            where m.class_id=c.id and m.student_id=(select auth.uid()) and m.is_active
          ))
        )
    )
  end;
$$;

create function private.can_manage_class_drive_folder(p_class_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$
  select case
    when private.current_role() in (
      'owner'::public.dli_role,'admin'::public.dli_role,
      'assistant_admin'::public.dli_role
    ) then exists(
      select 1 from public.teaching_classes c where c.id=p_class_id
    )
    when private.current_role()='tutor'::public.dli_role then exists(
      select 1 from public.teaching_classes c
      where c.id=p_class_id and c.state='published'
        and (
          c.tutor_id=(select auth.uid()) or exists(
            select 1 from public.dli_class_co_tutors ct
            where ct.class_id=c.id and ct.tutor_id=(select auth.uid()) and ct.is_active
          )
        )
    )
    else false
  end;
$$;
revoke all on function private.can_read_class_drive_folder(uuid),
  private.can_manage_class_drive_folder(uuid) from public,anon,authenticated;
grant execute on function private.can_read_class_drive_folder(uuid),
  private.can_manage_class_drive_folder(uuid) to authenticated;

create policy dli_class_drive_folder_read on public.dli_class_drive_folders
  for select to authenticated
  using ((select private.can_read_class_drive_folder(class_id)));
create policy dli_class_drive_folder_insert on public.dli_class_drive_folders
  for insert to authenticated
  with check ((select private.can_manage_class_drive_folder(class_id)));
create policy dli_class_drive_folder_update on public.dli_class_drive_folders
  for update to authenticated
  using ((select private.can_manage_class_drive_folder(class_id)))
  with check ((select private.can_manage_class_drive_folder(class_id)));

create function private.guard_class_drive_folder_change()
returns trigger language plpgsql security invoker set search_path=''
as $$
begin
  if tg_op='UPDATE' and (
    new.class_id is distinct from old.class_id
    or new.created_by is distinct from old.created_by
    or new.created_at is distinct from old.created_at
  ) then
    raise exception 'Drive folder identity and creation metadata are immutable'
      using errcode='42501';
  end if;
  new.updated_at:=now();
  return new;
end;
$$;
revoke all on function private.guard_class_drive_folder_change()
  from public,anon,authenticated;
create trigger dli_class_drive_folder_guard before insert or update
  on public.dli_class_drive_folders for each row
  execute function private.guard_class_drive_folder_change();

create function private.audit_class_drive_folder_change()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  insert into public.audit_logs(actor_id,event_type,details)
  values (
    (select auth.uid()),
    case when tg_op='INSERT' then 'academic.drive_folder_link_added'
      else 'academic.drive_folder_link_changed' end,
    jsonb_build_object('class_id',new.class_id)
  );
  return new;
end;
$$;
revoke all on function private.audit_class_drive_folder_change()
  from public,anon,authenticated;
create trigger dli_class_drive_folder_audit after insert or update
  on public.dli_class_drive_folders for each row
  execute function private.audit_class_drive_folder_change();

alter table public.in_app_announcements
  add column is_urgent boolean not null default false;
grant insert(is_urgent) on public.in_app_announcements to authenticated;
grant update(is_urgent) on public.in_app_announcements to authenticated;

create function private.guard_in_app_announcement_urgency()
returns trigger language plpgsql security invoker set search_path=''
as $$
begin
  if new.status='published' and new.is_urgent is distinct from old.is_urgent then
    raise exception 'Urgency must be set on the draft before independent publication'
      using errcode='42501';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_in_app_announcement_urgency()
  from public,anon,authenticated;
create trigger in_app_announcement_urgent_guard before update
  on public.in_app_announcements for each row
  execute function private.guard_in_app_announcement_urgency();
