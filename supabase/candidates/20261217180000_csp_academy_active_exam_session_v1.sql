-- CANDIDATE ONLY — not applied. Requires separate owner YES (Agent 1 / protected SQL pack).
-- Purpose: Core-authoritative in-progress Academy exam sessions so Kompis guards
-- can fail closed across devices without relying solely on the APP HMAC cookie.
-- Rollback: drop functions then table (nondestructive to completed attempts).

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

-- RPCs (stubs documented for A1): csp_begin_academy_exam_session, csp_end_academy_exam_session,
-- csp_get_academy_exam_session_for_auth — security definer, search_path=public, partner-scoped.
comment on table public.csp_academy_active_exam_sessions is
  'CANDIDATE: in-progress CSP Academy exam sessions for server-side Kompis pause. Not applied without owner YES.';
