-- SQL CANDIDATE — NOT APPLIED
-- Task: AIPIFY_AGENT5_INTELLIGENT_KNOWLEDGE_TRANSLATION_MASTER_V1
-- Target: Staging auedugihkduoaikfusqe first (separate YES); Production qbcqoixhrvhnuwphefvw only after Staging PASS
-- Purpose: Durable Platform Knowledge translation job + unit store (draft-only worker contract).
-- Does NOT: call models, publish knowledge, mutate knowledge_evolution_articles content, seed data.
-- Depends on: public._kel278_require_platform_admin()
-- Note: Does not write knowledge_evolution_audit_logs (event_type check is closed set).
-- Gate: exact owner YES token + SHA256. Do not apply from agent without YES PACK.

create table if not exists public.platform_knowledge_translation_jobs (
  id uuid primary key default gen_random_uuid(),
  status text not null
    check (status = any (array[
      'pending_confirmation'::text,
      'queued'::text,
      'running'::text,
      'paused'::text,
      'cancelled'::text,
      'completed'::text,
      'failed'::text
    ])),
  source_locale text not null default 'no',
  mode text not null
    check (mode = any (array[
      'missing_only'::text,
      'refresh_outdated_as_draft'::text,
      'retry_failed'::text
    ])),
  scope text not null,
  target_locales text[] not null default '{}'::text[],
  plan_snapshot jsonb not null default '{}'::jsonb,
  cost_cap_usd numeric(12, 4),
  estimated_cost_usd numeric(12, 4),
  actual_cost_usd numeric(12, 4),
  pricing_available boolean not null default false,
  units_planned integer not null default 0,
  units_completed integer not null default 0,
  units_failed integer not null default 0,
  units_skipped integer not null default 0,
  created_by uuid,
  last_error text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.platform_knowledge_translation_units (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.platform_knowledge_translation_jobs (id) on delete cascade,
  kind text not null check (kind = any (array['article'::text, 'faq'::text])),
  identity_key text not null,
  source_article_id uuid,
  source_external_id text not null,
  source_locale text not null,
  source_revision text not null,
  target_locale text not null,
  action text not null
    check (action = any (array[
      'translate'::text,
      'skip_existing'::text,
      'refresh_outdated'::text,
      'retry_failed'::text
    ])),
  status text not null
    check (status = any (array[
      'queued'::text,
      'translating'::text,
      'validating'::text,
      'saved_draft'::text,
      'skipped'::text,
      'conflict'::text,
      'failed'::text,
      'paused'::text,
      'cancelled'::text,
      'completed'::text
    ])),
  draft_article_id uuid,
  attempt_count integer not null default 0,
  last_error text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (job_id, kind, identity_key, target_locale, source_revision)
);

create index if not exists platform_knowledge_translation_units_job_idx
  on public.platform_knowledge_translation_units (job_id, status);

alter table public.platform_knowledge_translation_jobs enable row level security;
alter table public.platform_knowledge_translation_units enable row level security;
revoke all on public.platform_knowledge_translation_jobs from public, anon, authenticated;
revoke all on public.platform_knowledge_translation_units from public, anon, authenticated;

create or replace function public.create_platform_knowledge_translation_job(
  p_plan jsonb,
  p_idempotency_key text default null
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
  if p_plan is null or jsonb_typeof(p_plan) <> 'object' then
    raise exception 'invalid_plan';
  end if;

  insert into public.platform_knowledge_translation_jobs (
    status,
    source_locale,
    mode,
    scope,
    target_locales,
    plan_snapshot,
    pricing_available,
    units_planned,
    units_skipped,
    created_by
  ) values (
    'pending_confirmation',
    coalesce(p_plan->>'sourceLocale', 'no'),
    coalesce(p_plan->>'mode', 'missing_only'),
    coalesce(p_plan->>'scope', 'all_articles'),
    coalesce(
      array(select jsonb_array_elements_text(coalesce(p_plan->'targetLocales', '[]'::jsonb))),
      '{}'::text[]
    ),
    p_plan,
    coalesce((p_plan->'cost'->>'pricingAvailable')::boolean, false),
    coalesce((p_plan->>'unitsToTranslate')::integer, 0),
    coalesce((p_plan->>'unitsSkippedExisting')::integer, 0),
    auth.uid()
  )
  returning * into v_job;

  return jsonb_build_object(
    'ok', true,
    'job_id', v_job.id,
    'status', v_job.status,
    'persistence', 'core_rpc'
  );
end;
$$;

create or replace function public.list_platform_knowledge_translation_jobs(
  p_limit integer default 50
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public._kel278_require_platform_admin();
  return coalesce((
    select jsonb_agg(to_jsonb(j) order by j.created_at desc)
    from (
      select *
      from public.platform_knowledge_translation_jobs
      order by created_at desc
      limit greatest(1, least(coalesce(p_limit, 50), 200))
    ) j
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.create_platform_knowledge_translation_job(jsonb, text) from public, anon;
revoke all on function public.list_platform_knowledge_translation_jobs(integer) from public, anon;
grant execute on function public.create_platform_knowledge_translation_job(jsonb, text) to authenticated;
grant execute on function public.list_platform_knowledge_translation_jobs(integer) to authenticated;
