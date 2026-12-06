-- PLATFORM KOMPIS ANSWER FEEDBACK V1 (candidate — DO NOT APPLY without owner YES)
-- Feature owner: PLATFORM ADMIN
-- Scope: authenticated Platform / Support Kompis answer votes only.
-- Must NOT write companion_answer_feedback or website_kompis_answer_feedback.

create table if not exists public.platform_kompis_answer_feedback (
  id uuid primary key default gen_random_uuid(),
  actor_auth_user_id uuid not null,
  actor_platform_role text not null check (
    actor_platform_role in ('super_admin', 'platform_support')
  ),
  workspace text not null check (workspace in ('platform', 'support')),
  locale text not null default 'en',
  message_id text not null check (char_length(message_id) <= 120),
  feedback_type text not null check (feedback_type in ('helpful', 'not_helpful')),
  negative_reason text check (
    negative_reason is null
    or negative_reason in (
      'incorrect',
      'incomplete',
      'outdated',
      'hard_to_understand',
      'wrong_language',
      'other'
    )
  ),
  pathname text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists platform_kompis_answer_feedback_actor_message_uidx
  on public.platform_kompis_answer_feedback (actor_auth_user_id, message_id);

create index if not exists platform_kompis_answer_feedback_created_idx
  on public.platform_kompis_answer_feedback (created_at desc);

alter table public.platform_kompis_answer_feedback enable row level security;
revoke all on table public.platform_kompis_answer_feedback from public, anon, authenticated;

drop policy if exists platform_kompis_answer_feedback_deny_all on public.platform_kompis_answer_feedback;
create policy platform_kompis_answer_feedback_deny_all
  on public.platform_kompis_answer_feedback
  for all
  using (false)
  with check (false);

create or replace function public.record_platform_kompis_answer_feedback(
  p_workspace text,
  p_locale text,
  p_message_id text,
  p_feedback_type text,
  p_negative_reason text default null,
  p_pathname text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_auth uuid := auth.uid();
  v_role text;
  v_workspace text;
  v_id uuid;
begin
  if v_auth is null then
    raise exception 'Not authorized';
  end if;

  select pa.role::text
  into v_role
  from public.platform_admins pa
  where pa.auth_user_id = v_auth
  limit 1;

  if v_role is null then
    raise exception 'Not authorized';
  end if;

  if v_role = 'platform_support' then
    v_workspace := 'support';
  else
    v_workspace := 'platform';
  end if;

  -- Client may request support; never escalate support → platform aggregates.
  if coalesce(p_workspace, '') = 'support' then
    v_workspace := 'support';
  end if;

  if v_workspace not in ('platform', 'support') then
    raise exception 'Not authorized';
  end if;

  if coalesce(p_feedback_type, '') not in ('helpful', 'not_helpful') then
    return jsonb_build_object('ok', false, 'error', 'invalid_feedback_type');
  end if;

  if coalesce(trim(p_message_id), '') = '' then
    return jsonb_build_object('ok', false, 'error', 'invalid_message');
  end if;

  insert into public.platform_kompis_answer_feedback (
    actor_auth_user_id,
    actor_platform_role,
    workspace,
    locale,
    message_id,
    feedback_type,
    negative_reason,
    pathname
  ) values (
    v_auth,
    case when v_role = 'platform_support' then 'platform_support' else 'super_admin' end,
    v_workspace,
    left(coalesce(nullif(trim(p_locale), ''), 'en'), 16),
    left(trim(p_message_id), 120),
    p_feedback_type,
    case
      when p_feedback_type = 'not_helpful' then left(coalesce(p_negative_reason, ''), 64)
      else null
    end,
    left(coalesce(p_pathname, ''), 500)
  )
  on conflict (actor_auth_user_id, message_id)
  do update set
    feedback_type = excluded.feedback_type,
    negative_reason = excluded.negative_reason,
    locale = excluded.locale,
    pathname = excluded.pathname,
    workspace = excluded.workspace,
    updated_at = now()
  returning id into v_id;

  return jsonb_build_object(
    'ok', true,
    'recorded', true,
    'persistence', 'enabled',
    'id', v_id,
    'workspace', v_workspace
  );
end;
$$;

revoke all on function public.record_platform_kompis_answer_feedback(text, text, text, text, text, text) from public;
grant execute on function public.record_platform_kompis_answer_feedback(text, text, text, text, text, text) to authenticated;

comment on table public.platform_kompis_answer_feedback is
  'Platform Admin / Support Kompis answer feedback. Not APP companion or Website Kompis feedback.';
