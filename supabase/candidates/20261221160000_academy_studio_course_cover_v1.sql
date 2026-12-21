-- CANDIDATE ONLY — not applied without an exact owner YES naming this pack.
-- AIPIFY_ACADEMY_STUDIO_PROFESSIONAL_LAYOUT_AND_CORE_VERIFICATION_V1
-- Purpose: persist a canonical course cover on Academy Studio courses and
-- copy that cover to the linked seller-catalog artwork_url used by learner cards.
-- Does NOT seed covers, upload owner images, change chapters, exams, prices,
-- certificates, or reapply completed PACK A/B/C.
-- Course cover is independent of chapter media.

do $preflight$
begin
  if to_regclass('public.academy_studio_courses') is null
     or to_regclass('public.csp_academy_courses') is null
     or to_regprocedure('public._academy_studio_require_course_write(uuid)') is null
     or to_regprocedure('public._ast284_build_course_row(public.academy_studio_courses)') is null then
    raise exception 'academy_studio_course_cover_preflight_missing_objects' using errcode = 'P0001';
  end if;
end
$preflight$;

alter table public.academy_studio_courses
  add column if not exists cover_url text;
alter table public.academy_studio_courses
  add column if not exists cover_alt text;
alter table public.academy_studio_courses
  add column if not exists cover_caption text;

create or replace function public.set_academy_studio_course_cover(
  p_course_id uuid,
  p_cover_url text,
  p_cover_alt text default '',
  p_cover_caption text default ''
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_course public.academy_studio_courses;
  v_url text;
  v_alt text;
  v_caption text;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;

  v_course := public._academy_studio_require_course_write(p_course_id);
  v_url := nullif(btrim(coalesce(p_cover_url, '')), '');
  v_alt := btrim(coalesce(p_cover_alt, ''));
  v_caption := btrim(coalesce(p_cover_caption, ''));

  if v_url is not null and v_url !~* '^https?://' then
    return jsonb_build_object('ok', false, 'error', 'invalid_cover_url');
  end if;

  update public.academy_studio_courses
     set cover_url = v_url,
         cover_alt = nullif(v_alt, ''),
         cover_caption = nullif(v_caption, ''),
         updated_at = now()
   where id = v_course.id
   returning * into v_course;

  if v_course.csp_course_id is not null then
    update public.csp_academy_courses
       set artwork_url = v_url
     where id = v_course.csp_course_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'course_id', v_course.id,
    'cover_url', v_course.cover_url,
    'cover_alt', v_course.cover_alt,
    'cover_caption', v_course.cover_caption
  );
end;
$$;

revoke all on function public.set_academy_studio_course_cover(uuid, text, text, text) from public, anon;
grant execute on function public.set_academy_studio_course_cover(uuid, text, text, text) to authenticated;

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
    'cover_url', p_course.cover_url,
    'cover_alt', p_course.cover_alt,
    'cover_caption', p_course.cover_caption,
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
