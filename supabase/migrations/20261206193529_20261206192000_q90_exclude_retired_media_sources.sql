-- Q90: remove retired in-app conferencing and legacy notice records from the media index.
-- Q83 revoked authenticated access to these source tables; the Q64 security-invoker view must no longer query them.

create or replace view public.platform_media_index
with (security_invoker = true) as
select 'lesson_files:' || s.id::text as id,
  s.file_name::text as title,
  l.title::text as description,
  case when s.mime_type ilike 'image/%' then 'Photos' when s.mime_type ilike 'video/%' then 'Videos' when s.mime_type ilike 'audio/%' then 'Audio' else 'Documents' end::text as media_type,
  s.mime_type::text as mime_type,
  'storage://dli-lesson-files/' || s.object_path::text as file_url,
  c.title::text as course_or_tag,
  s.created_by::uuid as uploaded_by,
  'role_scoped'::text as visibility_role,
  s.created_at::timestamptz as created_at,
  'lesson_files'::text as source_table,
  s.id as source_id,
  '/study'::text as target_route,
  'dli-lesson-files'::text as storage_bucket,
  s.object_path::text as storage_path
from public.lesson_files s
join public.lessons l on l.id=s.lesson_id
left join public.course_offerings o on o.id=l.offering_id
left join public.courses c on c.id=o.course_id
where s.is_ready and s.object_path is not null
union all
select 'lesson_resources:' || s.id::text as id,
  s.title::text as title,
  l.title::text as description,
  case when s.resource_type ilike '%video%' then 'Videos' when s.resource_type ilike '%audio%' then 'Audio' when s.resource_type ilike '%image%' or s.resource_type ilike '%photo%' then 'Photos' when s.resource_type ilike '%pdf%' or s.resource_type ilike '%document%' then 'Documents' else 'Links' end::text as media_type,
  null::text as mime_type,
  s.resource_url::text as file_url,
  c.title::text as course_or_tag,
  s.created_by::uuid as uploaded_by,
  'role_scoped'::text as visibility_role,
  s.created_at::timestamptz as created_at,
  'lesson_resources'::text as source_table,
  s.id as source_id,
  '/study'::text as target_route,
  null::text as storage_bucket,
  null::text as storage_path
from public.lesson_resources s
join public.lessons l on l.id=s.lesson_id
left join public.course_offerings o on o.id=l.offering_id
left join public.courses c on c.id=o.course_id
where s.is_published and s.resource_url ~* '^https://[^[:space:]]+$'
union all
select 'lessons:' || s.id::text as id,
  s.title::text as title,
  left(s.content,180)::text as description,
  'Lessons'::text as media_type,
  null::text as mime_type,
  null::text as file_url,
  c.title::text as course_or_tag,
  s.created_by::uuid as uploaded_by,
  'role_scoped'::text as visibility_role,
  s.created_at::timestamptz as created_at,
  'lessons'::text as source_table,
  s.id as source_id,
  '/study'::text as target_route,
  null::text as storage_bucket,
  null::text as storage_path
from public.lessons s
left join public.course_offerings o on o.id=s.offering_id
left join public.courses c on c.id=o.course_id
where s.is_published
union all
select 'learning_assignments:' || s.id::text as id,
  s.title::text as title,
  left(s.instructions,180)::text as description,
  'Assignments'::text as media_type,
  null::text as mime_type,
  null::text as file_url,
  c.title::text as course_or_tag,
  s.created_by::uuid as uploaded_by,
  'role_scoped'::text as visibility_role,
  s.created_at::timestamptz as created_at,
  'learning_assignments'::text as source_table,
  s.id as source_id,
  '/study?tab=assignments'::text as target_route,
  null::text as storage_bucket,
  null::text as storage_path
from public.learning_assignments s
left join public.course_offerings o on o.id=s.offering_id
left join public.courses c on c.id=o.course_id
where s.is_published
union all
select 'learning_quizzes:' || s.id::text as id,
  s.title::text as title,
  left(s.instructions,180)::text as description,
  'Quizzes'::text as media_type,
  null::text as mime_type,
  null::text as file_url,
  c.title::text as course_or_tag,
  s.created_by::uuid as uploaded_by,
  'role_scoped'::text as visibility_role,
  s.created_at::timestamptz as created_at,
  'learning_quizzes'::text as source_table,
  s.id as source_id,
  '/study?tab=quizzes'::text as target_route,
  null::text as storage_bucket,
  null::text as storage_path
from public.learning_quizzes s
left join public.course_offerings o on o.id=s.offering_id
left join public.courses c on c.id=o.course_id
where s.is_published
union all
select 'class_sessions:' || s.id::text as id,
  s.title::text as title,
  coalesce(s.notes,s.venue)::text as description,
  'Events'::text as media_type,
  null::text as mime_type,
  case when s.meeting_url ~* '^https://[^[:space:]]+$' then s.meeting_url else null end::text as file_url,
  c.title::text as course_or_tag,
  s.created_by::uuid as uploaded_by,
  'role_scoped'::text as visibility_role,
  s.created_at::timestamptz as created_at,
  'class_sessions'::text as source_table,
  s.id as source_id,
  '/classes'::text as target_route,
  null::text as storage_bucket,
  null::text as storage_path
from public.class_sessions s
left join public.course_offerings o on o.id=s.offering_id
left join public.courses c on c.id=o.course_id
where s.is_published and not s.is_cancelled
union all
select 'teaching_classes:' || s.id::text as id,
  coalesce(s.class_group_name,s.subject_name,'Class timetable')::text as title,
  s.subject_name::text as description,
  'Events'::text as media_type,
  null::text as mime_type,
  case when s.meeting_url ~* '^https://[^[:space:]]+$' then s.meeting_url else null end::text as file_url,
  s.subject_name::text as course_or_tag,
  s.created_by::uuid as uploaded_by,
  'role_scoped'::text as visibility_role,
  s.created_at::timestamptz as created_at,
  'teaching_classes'::text as source_table,
  s.id as source_id,
  '/classes'::text as target_route,
  null::text as storage_bucket,
  null::text as storage_path
from public.teaching_classes s

where s.state='published'
union all
select 'dli_direct_files:' || s.id::text as id,
  s.original_name::text as title,
  'Shared in a private conversation'::text as description,
  case when s.mime_type ilike 'image/%' then 'Photos' when s.mime_type ilike 'video/%' then 'Videos' when s.mime_type ilike 'audio/%' then 'Audio' else 'Documents' end::text as media_type,
  s.mime_type::text as mime_type,
  'storage://dli-chat-files/' || s.object_path::text as file_url,
  'Private conversation'::text as course_or_tag,
  s.uploader_id::uuid as uploaded_by,
  'private_thread'::text as visibility_role,
  s.created_at::timestamptz as created_at,
  'dli_direct_files'::text as source_table,
  s.id as source_id,
  '/communications'::text as target_route,
  'dli-chat-files'::text as storage_bucket,
  s.object_path::text as storage_path
from public.dli_direct_files s

where s.is_ready and s.object_path is not null and exists(select 1 from public.dli_direct_messages m where m.file_id=s.id and m.thread_id=s.thread_id and m.deleted_at is null)
union all
select 'in_app_announcements:' || s.id::text as id,
  s.title::text as title,
  left(s.body,180)::text as description,
  'Announcements'::text as media_type,
  null::text as mime_type,
  null::text as file_url,
  null::text as course_or_tag,
  s.author_id::uuid as uploaded_by,
  coalesce(s.audience_role::text,'role_scoped')::text as visibility_role,
  s.created_at::timestamptz as created_at,
  'in_app_announcements'::text as source_table,
  s.id as source_id,
  '/announcements'::text as target_route,
  null::text as storage_bucket,
  null::text as storage_path
from public.in_app_announcements s

where s.status='published';

DROP TRIGGER IF EXISTS platform_media_touch_revision ON public.dli_conference_rooms;
DROP TRIGGER IF EXISTS platform_media_touch_revision ON public.dli_notices;

COMMENT ON VIEW public.platform_media_index IS 'Role-scoped index over active learning, class, private message, and announcement sources. Retired conference and legacy notice tables are excluded; each remaining source keeps its own RLS.';

