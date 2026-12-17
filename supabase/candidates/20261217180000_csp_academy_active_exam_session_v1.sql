-- CANDIDATE ONLY — not applied without owner YES naming the consolidated V4 YES pack.
-- Purpose: Core-authoritative in-progress Academy exam sessions for server-side Kompis pause
-- (complements APP HMAC cookie). Same file for Staging then Production (separate YES tokens).
-- Preserve: csp_academy_attempts, csp_product_certifications, course progress — untouched.
-- Rollback: see AIPIFY_AGENT_7_ACADEMY_V4_PROTECTED_SQL_CONSOLIDATED_YES_PACK.text

create table if not exists public.csp_academy_active_exam_sessions (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.csp_partner_profiles (id) on delete cascade,
  auth_user_id uuid not null,
  course_id uuid not null references public.csp_academy_courses (id) on delete restrict,
  product_key text not null,
  mode text not null check (mode in ('practice', 'certification')),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  abandoned_at timestamptz,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (auth_user_id)
);

create index if not exists csp_academy_active_exam_sessions_active_idx
  on public.csp_academy_active_exam_sessions (auth_user_id, expires_at)
  where abandoned_at is null and submitted_at is null;

alter table public.csp_academy_active_exam_sessions enable row level security;
revoke all on public.csp_academy_active_exam_sessions from public, anon, authenticated;

drop policy if exists csp_academy_active_exam_sessions_deny_all on public.csp_academy_active_exam_sessions;
create policy csp_academy_active_exam_sessions_deny_all
  on public.csp_academy_active_exam_sessions
  for all
  to authenticated, anon
  using (false)
  with check (false);

comment on table public.csp_academy_active_exam_sessions is
  'In-progress CSP Academy exam sessions for server-side Kompis pause. Access via security definer RPCs only.';

-- Begin / replace active session for the authenticated partner (one per auth user).
create or replace function public.csp_begin_academy_exam_session(
  p_course_id uuid,
  p_product_key text,
  p_mode text,
  p_ttl_seconds integer default 14400
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_partner public.csp_partner_profiles%rowtype;
  v_course public.csp_academy_courses%rowtype;
  v_mode text := lower(btrim(coalesce(p_mode, '')));
  v_ttl integer := greatest(300, least(coalesce(p_ttl_seconds, 14400), 28800));
  v_row public.csp_academy_active_exam_sessions%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  if v_mode not in ('practice', 'certification') then
    return jsonb_build_object('ok', false, 'error', 'invalid_mode');
  end if;
  if p_course_id is null or length(btrim(coalesce(p_product_key, ''))) < 2 then
    return jsonb_build_object('ok', false, 'error', 'invalid_course');
  end if;

  select * into v_partner from public.csp_partner_profiles where auth_user_id = v_uid;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'partner_not_found');
  end if;
  if v_partner.status not in ('approved', 'active', 'certified', 'in_academy') then
    return jsonb_build_object('ok', false, 'error', 'partner_not_eligible');
  end if;

  select * into v_course from public.csp_academy_courses where id = p_course_id and published;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'course_not_found');
  end if;

  insert into public.csp_academy_active_exam_sessions (
    partner_id, auth_user_id, course_id, product_key, mode, expires_at
  ) values (
    v_partner.id, v_uid, v_course.id, btrim(p_product_key), v_mode, now() + make_interval(secs => v_ttl)
  )
  on conflict (auth_user_id) do update set
    partner_id = excluded.partner_id,
    course_id = excluded.course_id,
    product_key = excluded.product_key,
    mode = excluded.mode,
    started_at = now(),
    expires_at = excluded.expires_at,
    abandoned_at = null,
    submitted_at = null
  returning * into v_row;

  perform public._csp_audit(
    v_uid, 'partner', 'academy_exam_session_begin',
    'csp_academy_active_exam_sessions', v_row.id,
    jsonb_build_object('course_id', v_course.id, 'product_key', v_row.product_key, 'mode', v_row.mode)
  );

  return jsonb_build_object(
    'ok', true,
    'active', true,
    'session_id', v_row.id,
    'course_id', v_row.course_id,
    'product_key', v_row.product_key,
    'mode', v_row.mode,
    'expires_at', v_row.expires_at
  );
end;
$$;

create or replace function public.csp_end_academy_exam_session(
  p_reason text default 'submitted'
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_reason text := lower(btrim(coalesce(p_reason, 'submitted')));
  v_row public.csp_academy_active_exam_sessions%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  if v_reason not in ('submitted', 'abandoned', 'expired') then
    v_reason := 'abandoned';
  end if;

  select * into v_row
  from public.csp_academy_active_exam_sessions
  where auth_user_id = v_uid
  for update;
  if not found then
    return jsonb_build_object('ok', true, 'active', false);
  end if;

  if v_reason = 'submitted' then
    update public.csp_academy_active_exam_sessions
    set submitted_at = now(), abandoned_at = null
    where id = v_row.id;
  else
    update public.csp_academy_active_exam_sessions
    set abandoned_at = now()
    where id = v_row.id and submitted_at is null;
  end if;

  perform public._csp_audit(
    v_uid, 'partner', 'academy_exam_session_end',
    'csp_academy_active_exam_sessions', v_row.id,
    jsonb_build_object('reason', v_reason)
  );

  return jsonb_build_object('ok', true, 'active', false, 'reason', v_reason);
end;
$$;

-- Active session for auth user. Service role may pass p_auth_user_id for companion worker.
create or replace function public.csp_get_academy_exam_session_for_auth(
  p_auth_user_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_target uuid;
  v_row public.csp_academy_active_exam_sessions%rowtype;
  v_service boolean := public._csp_is_service_role();
begin
  if p_auth_user_id is not null then
    if not v_service then
      return jsonb_build_object('ok', false, 'error', 'forbidden');
    end if;
    v_target := p_auth_user_id;
  else
    if v_uid is null then
      return jsonb_build_object('ok', false, 'error', 'unauthorized');
    end if;
    v_target := v_uid;
  end if;

  select * into v_row
  from public.csp_academy_active_exam_sessions
  where auth_user_id = v_target
    and submitted_at is null
    and abandoned_at is null
    and expires_at > now();

  if not found then
    return jsonb_build_object('ok', true, 'active', false);
  end if;

  return jsonb_build_object(
    'ok', true,
    'active', true,
    'session_id', v_row.id,
    'course_id', v_row.course_id,
    'product_key', v_row.product_key,
    'mode', v_row.mode,
    'started_at', v_row.started_at,
    'expires_at', v_row.expires_at,
    'reason', 'kompis_disabled_during_exam'
  );
end;
$$;

revoke all on function public.csp_begin_academy_exam_session(uuid, text, text, integer) from public, anon;
revoke all on function public.csp_end_academy_exam_session(text) from public, anon;
revoke all on function public.csp_get_academy_exam_session_for_auth(uuid) from public, anon;

grant execute on function public.csp_begin_academy_exam_session(uuid, text, text, integer) to authenticated;
grant execute on function public.csp_end_academy_exam_session(text) to authenticated;
grant execute on function public.csp_get_academy_exam_session_for_auth(uuid) to authenticated, service_role;
