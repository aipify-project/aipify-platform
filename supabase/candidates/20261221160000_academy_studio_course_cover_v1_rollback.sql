-- Nondestructive rollback for academy studio course cover V1.
-- Restores the previous course-row builder. Leaves nullable cover columns in place.
-- Does not delete attempts, certificates, modules, questions, or media objects.

drop function if exists public.set_academy_studio_course_cover(uuid, text, text, text);

create or replace function public._ast284_build_course_row(p_course public.academy_studio_courses)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_modules jsonb; v_questions jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', m.id, 'module_order', m.module_order, 'module_type', m.module_type,
    'title', m.title, 'content', m.content, 'estimated_minutes', m.estimated_minutes
  ) order by m.module_order), '[]'::jsonb)
  into v_modules from public.academy_studio_modules m where m.course_id = p_course.id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', q.id, 'question_type', q.question_type, 'prompt', q.prompt,
    'options', q.options, 'correct_answer', q.correct_answer,
    'difficulty_score', q.difficulty_score
  )), '[]'::jsonb)
  into v_questions from public.academy_studio_questions q where q.course_id = p_course.id;

  return jsonb_build_object(
    'id', p_course.id, 'title', p_course.title, 'description', p_course.description,
    'audience', p_course.audience, 'difficulty', p_course.difficulty, 'language', p_course.language,
    'estimated_duration_minutes', p_course.estimated_duration_minutes,
    'certification_required', p_course.certification_required,
    'renewal_period_days', p_course.renewal_period_days,
    'passing_threshold', p_course.passing_threshold,
    'exam_question_count', p_course.exam_question_count,
    'csp_product_key', p_course.csp_product_key,
    'status', p_course.status,
    'workflow_step', p_course.workflow_step, 'objective', p_course.objective,
    'outline', p_course.outline, 'content_types', p_course.content_types,
    'ai_generation_notes', p_course.ai_generation_notes,
    'video_production_meta', p_course.video_production_meta,
    'published_at', p_course.published_at,
    'modules', v_modules, 'questions', v_questions,
    'created_at', p_course.created_at, 'updated_at', p_course.updated_at
  );
end; $$;
