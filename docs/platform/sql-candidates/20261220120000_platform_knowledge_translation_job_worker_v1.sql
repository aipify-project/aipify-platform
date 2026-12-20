-- SQL CANDIDATE — NOT APPLIED
-- Task: AIPIFY_AGENT_3_FAQ_ARTICLES_BULK_PUBLISH_TRANSLATION_FUNCTIONAL_CLOSURE_V3
-- Target: Staging auedugihkduoaikfusqe first (separate YES); Production only after Staging PASS
-- Purpose: Durable start/status writers for existing translation job + unit tables.
-- Does NOT: call models, publish knowledge, mutate owner FAQ/article content, seed data.
-- Depends on: public.platform_knowledge_translation_jobs / units already applied.
-- Gate: exact owner YES token + SHA256. Do not apply from agent without YES PACK.

create or replace function public.get_platform_knowledge_translation_job(
  p_job_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.platform_knowledge_translation_jobs;
begin
  perform public._kel278_require_platform_admin();
  select * into v_job
  from public.platform_knowledge_translation_jobs
  where id = p_job_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'job_not_found');
  end if;
  return jsonb_build_object('ok', true, 'job', to_jsonb(v_job));
end;
$$;

create or replace function public.start_platform_knowledge_translation_job(
  p_job_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.platform_knowledge_translation_jobs;
begin
  perform public._kel278_require_platform_admin();
  update public.platform_knowledge_translation_jobs
  set status = 'running',
      updated_at = timezone('utc', now()),
      last_error = null
  where id = p_job_id
    and status in ('pending_confirmation', 'queued', 'failed', 'paused')
  returning * into v_job;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'job_not_startable');
  end if;
  return jsonb_build_object('ok', true, 'job_id', v_job.id, 'status', v_job.status);
end;
$$;

create or replace function public.record_platform_knowledge_translation_unit(
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job_id uuid;
  v_unit public.platform_knowledge_translation_units;
begin
  perform public._kel278_require_platform_admin();
  v_job_id := nullif(p_payload->>'job_id', '')::uuid;
  if v_job_id is null then
    raise exception 'job_id required';
  end if;

  insert into public.platform_knowledge_translation_units (
    job_id, kind, identity_key, source_article_id, source_external_id,
    source_locale, source_revision, target_locale, action, status,
    draft_article_id, attempt_count, last_error
  ) values (
    v_job_id,
    coalesce(p_payload->>'kind', 'article'),
    coalesce(p_payload->>'identity_key', ''),
    nullif(p_payload->>'source_article_id', '')::uuid,
    coalesce(p_payload->>'source_external_id', ''),
    coalesce(p_payload->>'source_locale', 'no'),
    coalesce(p_payload->>'source_revision', ''),
    coalesce(p_payload->>'target_locale', ''),
    coalesce(p_payload->>'action', 'translate'),
    coalesce(p_payload->>'status', 'queued'),
    nullif(p_payload->>'draft_article_id', '')::uuid,
    coalesce((p_payload->>'attempt_count')::integer, 1),
    nullif(p_payload->>'last_error', '')
  )
  on conflict (job_id, kind, identity_key, target_locale, source_revision)
  do update set
    status = excluded.status,
    draft_article_id = coalesce(excluded.draft_article_id, public.platform_knowledge_translation_units.draft_article_id),
    attempt_count = public.platform_knowledge_translation_units.attempt_count + 1,
    last_error = excluded.last_error,
    updated_at = timezone('utc', now())
  returning * into v_unit;

  update public.platform_knowledge_translation_jobs j
  set units_completed = (
        select count(*) from public.platform_knowledge_translation_units u
        where u.job_id = v_job_id and u.status in ('saved_draft', 'completed')
      ),
      units_failed = (
        select count(*) from public.platform_knowledge_translation_units u
        where u.job_id = v_job_id and u.status = 'failed'
      ),
      units_skipped = (
        select count(*) from public.platform_knowledge_translation_units u
        where u.job_id = v_job_id and u.status in ('skipped', 'conflict')
      ),
      status = case
        when exists (
          select 1 from public.platform_knowledge_translation_units u
          where u.job_id = v_job_id and u.status in ('queued', 'translating', 'validating')
        ) then 'running'
        when exists (
          select 1 from public.platform_knowledge_translation_units u
          where u.job_id = v_job_id and u.status = 'failed'
        ) then 'failed'
        else 'completed'
      end,
      updated_at = timezone('utc', now())
  where j.id = v_job_id;

  return jsonb_build_object('ok', true, 'unit_id', v_unit.id, 'status', v_unit.status);
end;
$$;

revoke all on function public.get_platform_knowledge_translation_job(uuid) from public, anon;
revoke all on function public.start_platform_knowledge_translation_job(uuid) from public, anon;
revoke all on function public.record_platform_knowledge_translation_unit(jsonb) from public, anon;
grant execute on function public.get_platform_knowledge_translation_job(uuid) to authenticated;
grant execute on function public.start_platform_knowledge_translation_job(uuid) to authenticated;
grant execute on function public.record_platform_knowledge_translation_unit(jsonb) to authenticated;
