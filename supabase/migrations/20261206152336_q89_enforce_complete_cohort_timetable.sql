-- Q89: enforce the UI rule that every active course in a cohort is scheduled exactly once.
-- Protect the academic identity invariant at the SECURITY DEFINER database boundary.
-- This changes no memberships or existing records.
CREATE OR REPLACE FUNCTION private.dli_save_cohort_class_impl(
 p_source_cohort uuid,
 p_group_id uuid,p_programme_id uuid,p_level_id uuid,
 p_class_type text,p_start_date date,p_group_name text,p_meeting_url text,
 p_students uuid[],p_lessons jsonb
) RETURNS uuid LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO ''
AS $q33$
DECLARE
 v_group uuid;
 v_cohort uuid;
 v_class record;
 v_row record;
 v_second_name text;
 v_active_courses bigint;
 v_unique_course_subjects bigint;
 v_unique_lesson_subjects bigint;
BEGIN
 IF auth.uid() IS NULL OR private.current_role() NOT IN
   ('admin'::public.dli_role,'assistant_admin'::public.dli_role) THEN
   RAISE EXCEPTION 'Only authorised class managers may create a class'
     USING errcode='42501';
 END IF;
 IF p_lessons IS NULL OR jsonb_typeof(p_lessons)<>'array'
   OR jsonb_array_length(p_lessons) NOT BETWEEN 1 AND 15
 THEN RAISE EXCEPTION 'Select one to fifteen approved subjects and two Tutors per subject'
   USING errcode='23514'; END IF;
 FOR v_row IN SELECT * FROM jsonb_to_recordset(p_lessons)
   AS x(subject_id uuid,tutor_id uuid,second_tutor_id uuid,
        weekday integer,starts_at time,ends_at time)
 LOOP
   IF v_row.tutor_id IS NULL OR v_row.second_tutor_id IS NULL
      OR v_row.tutor_id=v_row.second_tutor_id OR
      NOT EXISTS (
        SELECT 1 FROM public.authorised_users a
        JOIN auth.users u ON u.id=a.auth_user_id
        WHERE a.auth_user_id=v_row.second_tutor_id
          AND a.role='tutor'::public.dli_role
          AND a.status='active'::public.dli_account_status
          AND a.email=lower(u.email)
          AND u.email_confirmed_at IS NOT NULL
      )
   THEN RAISE EXCEPTION 'Each subject requires two DIFFERENT, active, verified tutors'
     USING errcode='23514'; END IF;
 END LOOP;


 IF p_source_cohort IS NULL OR NOT EXISTS (
   SELECT 1 FROM public.cohorts h
   WHERE h.id=p_source_cohort AND h.is_active
     AND h.programme_id=p_programme_id AND h.academic_level_id=p_level_id
 ) THEN RAISE EXCEPTION 'Select a matching active cohort before creating a timetable'
     USING errcode='23514'; END IF;
 SELECT count(*),count(DISTINCT c.subject_id)
   INTO v_active_courses,v_unique_course_subjects
   FROM public.course_offerings o
   JOIN public.courses c ON c.id=o.course_id AND c.is_active
   WHERE o.cohort_id=p_source_cohort AND o.is_active;
 SELECT count(DISTINCT x.subject_id)
   INTO v_unique_lesson_subjects
   FROM jsonb_to_recordset(p_lessons) AS x(subject_id uuid);
 IF v_active_courses=0
   OR v_active_courses<>jsonb_array_length(p_lessons)
   OR v_unique_course_subjects<>v_active_courses
   OR v_unique_lesson_subjects<>v_active_courses
 THEN
   RAISE EXCEPTION 'Include each active cohort course exactly once; each course needs its own subject timetable'
     USING errcode='23514';
 END IF;

 IF EXISTS(
   SELECT 1 FROM jsonb_to_recordset(p_lessons)
     AS x(subject_id uuid,tutor_id uuid,second_tutor_id uuid,
          topics_per_meeting integer,weekday integer,starts_at time,ends_at time)
   WHERE x.topics_per_meeting IS NULL OR x.topics_per_meeting NOT BETWEEN 1 AND 10
      OR NOT EXISTS (
        SELECT 1 FROM public.course_offerings o JOIN public.courses c ON c.id=o.course_id
         WHERE o.cohort_id=p_source_cohort AND o.is_active
         AND c.id=o.course_id AND c.is_active
         AND c.subject_id=x.subject_id AND c.programme_id=p_programme_id
         AND c.academic_level_id=p_level_id
         AND EXISTS (SELECT 1 FROM public.dli_cohort_topic_plan tp
             WHERE tp.cohort_id=p_source_cohort AND tp.course_id=c.id)
       )
 ) THEN RAISE EXCEPTION 'Every selected course needs a saved ordered topic plan and delivery rate of 1–10'
     USING errcode='23514'; END IF;

 PERFORM pg_catalog.pg_advisory_xact_lock(825101);
 -- Original Q13 function remains the authoritative validated class/roster
 -- engine; additional academic assignments are never committed separately.
 v_group:=public.dli_save_teaching_group(
   p_group_id,p_programme_id,p_level_id,p_class_type,p_start_date,
   p_group_name,p_meeting_url,p_students,p_lessons
 );

 SELECT cohort_id INTO v_cohort FROM public.dli_class_curricula
   WHERE class_group_id=v_group FOR UPDATE;
 IF v_cohort IS NULL THEN
   INSERT INTO public.dli_class_curricula(class_group_id,cohort_id)
   VALUES(v_group,p_source_cohort);
 ELSIF v_cohort<>p_source_cohort THEN
   RAISE EXCEPTION 'A draft class cannot be moved to another cohort'
     USING errcode='23514';
 END IF;

 UPDATE public.dli_class_co_tutors x SET is_active=false,updated_at=now()
 WHERE x.class_id IN (SELECT id FROM public.teaching_classes
                      WHERE class_group_id=v_group) AND x.is_active;
 FOR v_row IN SELECT * FROM jsonb_to_recordset(p_lessons)
   AS x(subject_id uuid,tutor_id uuid,second_tutor_id uuid,
        weekday integer,starts_at time,ends_at time)
 LOOP
   SELECT c.id INTO v_class FROM public.teaching_classes c
    WHERE c.class_group_id=v_group AND c.subject_id=v_row.subject_id
      AND c.state='draft';
   IF v_class.id IS NULL THEN
     RAISE EXCEPTION 'Subject was not saved within this class group'
       USING errcode='23514';
   END IF;
   SELECT full_name INTO v_second_name FROM public.authorised_users
    WHERE auth_user_id=v_row.second_tutor_id;
   INSERT INTO public.dli_class_co_tutors(class_id,tutor_id,tutor_name,is_active,assigned_by)
   VALUES(v_class.id,v_row.second_tutor_id,v_second_name,true,auth.uid())
   ON CONFLICT (class_id) DO UPDATE SET
     tutor_id=excluded.tutor_id,tutor_name=excluded.tutor_name,
     is_active=true,assigned_by=auth.uid(),updated_at=now();
 END LOOP;

 -- A delivery rate belongs to the subject meeting, not to the shared cohort.
 FOR v_row IN SELECT * FROM jsonb_to_recordset(p_lessons)
   AS x(subject_id uuid,tutor_id uuid,second_tutor_id uuid,
        topics_per_meeting integer,weekday integer,starts_at time,ends_at time)
 LOOP
   INSERT INTO public.dli_class_topic_pacing(class_id,topics_per_meeting)
     SELECT c.id,v_row.topics_per_meeting FROM public.teaching_classes c
     WHERE c.class_group_id=v_group AND c.subject_id=v_row.subject_id
       AND c.state='draft'
   ON CONFLICT(class_id) DO UPDATE
     SET topics_per_meeting=EXCLUDED.topics_per_meeting;
 END LOOP;
 INSERT INTO public.audit_logs(actor_id,event_type,details)
 VALUES(auth.uid(),'class.cohort_draft_saved',
   pg_catalog.jsonb_build_object('group_id',v_group,
     'subjects',jsonb_array_length(p_lessons),'students',cardinality(p_students),
     'tutors_per_subject',2));
 RETURN v_group;
END $q33$;