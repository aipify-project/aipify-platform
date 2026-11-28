-- SQL CANDIDATE — NOT APPLIED
-- Task: AIPIFY_PUBLIC_GROWTH_SUPPORT_ACTIVATION_MASTER_V5 (Agent 3)
-- Target: Staging ONLY auedugihkduoaikfusqe
-- Purpose: Minimal presence_notifications + record_presence_notification compatibility
--          so the existing support notify candidate can be verified on Staging.
--
-- Mirrors Production contract observed 2026-11-28:
--   - table public.presence_notifications (incl. archived_at)
--   - tenant_id aligns with public.customers.id (NOT companies.id)
--   - record_presence_notification(...) SECURITY DEFINER search_path=public
-- Does NOT: touch Agent 4 heartbeat/live status, seeds, Production, or notify send RPC.
-- Does NOT: grant new table privileges to anon; RLS enabled; revoke authenticated/anon table access.
-- Gate: exact owner YES. Compute SHA256 at apply time (companion .sha256.txt).

create table if not exists public.presence_notifications (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.customers (id) on delete cascade,
  surface text not null default 'customer' check (surface in ('platform', 'customer', 'pilot')),
  event_type text not null,
  level text not null default 'informational' check (
    level in ('informational', 'important', 'action_required', 'critical')
  ),
  title text not null,
  body text,
  status text not null default 'pending' check (
    status in ('pending', 'delivered', 'read', 'dismissed', 'acted')
  ),
  channels jsonb not null default '["in_app"]'::jsonb,
  actions jsonb not null default '[]'::jsonb,
  action_href text,
  metadata jsonb not null default '{}'::jsonb,
  delivered_at timestamptz,
  read_at timestamptz,
  dismissed_at timestamptz,
  created_at timestamptz not null default now(),
  archived_at timestamptz
);

create index if not exists presence_notifications_tenant_idx
  on public.presence_notifications (tenant_id, created_at desc);

create index if not exists presence_notifications_status_idx
  on public.presence_notifications (tenant_id, status);

create index if not exists presence_notifications_inbox_active_idx
  on public.presence_notifications (tenant_id, created_at desc)
  where archived_at is null;

alter table public.presence_notifications enable row level security;
revoke all on public.presence_notifications from public, anon, authenticated;

create or replace function public.record_presence_notification(
  p_tenant_id uuid,
  p_event_type text,
  p_level text,
  p_title text,
  p_body text default null,
  p_channels jsonb default '["in_app"]'::jsonb,
  p_actions jsonb default '[]'::jsonb,
  p_action_href text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into public.presence_notifications (
    tenant_id, surface, event_type, level, title, body,
    status, channels, actions, action_href, metadata, delivered_at
  )
  values (
    p_tenant_id, 'customer', p_event_type, p_level, p_title, p_body,
    'delivered', coalesce(p_channels, '["in_app"]'::jsonb),
    coalesce(p_actions, '[]'::jsonb), p_action_href, coalesce(p_metadata, '{}'::jsonb), now()
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.record_presence_notification(
  uuid, text, text, text, text, jsonb, jsonb, text, jsonb
) from public, anon;

grant execute on function public.record_presence_notification(
  uuid, text, text, text, text, jsonb, jsonb, text, jsonb
) to authenticated, service_role;

-- ROLLBACK (owner-only, Staging):
--   drop function if exists public.record_presence_notification(uuid,text,text,text,text,jsonb,jsonb,text,jsonb);
--   drop table if exists public.presence_notifications;
