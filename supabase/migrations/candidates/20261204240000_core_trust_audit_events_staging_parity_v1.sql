-- CANDIDATE ONLY — Staging auedugihkduoaikfusqe. Do not apply without exact owner YES + SHA256.
-- Core Trust Audit dependency parity for SCC integrity V2 (option A).
-- Source of truth: supabase/migrations/20260610600000_trust_architecture_phase19.sql
--   (table + immutable trigger + record_trust_audit_event) verified against Production
--   qbcqoixhrvhnuwphefvw function body / RLS / FKs.
-- OUT OF SCOPE (not required by sealed SCC V2; Staging lacks company_users):
--   get_customer_security_overview(), get_platform_trust_governance().
-- No parallel audit log. No simplified substitute. production=NO under this pack.
-- SCC V2 candidate remains unchanged:
--   20261204234500_…_integrity_v2.sql SHA256 3bb39be8ceb4ec1c64f141047ea211e03b929def9285b48336f23f5d9feb7155

begin;

do $dep$
begin
  if to_regclass('public.customers') is null then
    raise exception 'dependency_missing_customers' using errcode = 'P0001';
  end if;
  if to_regclass('public.installations') is null then
    raise exception 'dependency_missing_installations' using errcode = 'P0001';
  end if;
end;
$dep$;

-- 1) Immutable trust audit log (Production-compatible shape)
create table if not exists public.trust_audit_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.customers (id) on delete cascade,
  installation_id uuid references public.installations (id) on delete set null,
  user_id uuid references auth.users (id) on delete set null,
  skill_id text,
  action text not null,
  reason text,
  approval_source text,
  outcome text not null default 'pending',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.trust_audit_events
  drop constraint if exists trust_audit_events_outcome_check;

alter table public.trust_audit_events
  add constraint trust_audit_events_outcome_check check (
    outcome in ('success', 'failure', 'blocked', 'pending')
  );

alter table public.trust_audit_events enable row level security;
revoke all on public.trust_audit_events from public, authenticated, anon;

create index if not exists trust_audit_events_tenant_id_idx
  on public.trust_audit_events (tenant_id, created_at desc);

create or replace function public._trust_audit_immutable()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Trust audit events are immutable';
end;
$$;

drop trigger if exists trust_audit_events_immutable on public.trust_audit_events;
create trigger trust_audit_events_immutable
  before update or delete on public.trust_audit_events
  for each row execute function public._trust_audit_immutable();

-- 2) Record trust audit event (signature + body match Production baseline)
create or replace function public.record_trust_audit_event(
  p_tenant_id uuid,
  p_action text,
  p_outcome text default 'pending',
  p_skill_id text default null,
  p_reason text default null,
  p_approval_source text default null,
  p_installation_id uuid default null,
  p_details jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_id uuid;
begin
  if p_outcome not in ('success', 'failure', 'blocked', 'pending') then
    raise exception 'Invalid audit outcome';
  end if;

  insert into public.trust_audit_events (
    tenant_id,
    installation_id,
    user_id,
    skill_id,
    action,
    reason,
    approval_source,
    outcome,
    details
  )
  values (
    p_tenant_id,
    p_installation_id,
    auth.uid(),
    p_skill_id,
    p_action,
    p_reason,
    p_approval_source,
    p_outcome,
    coalesce(p_details, '{}'::jsonb)
  )
  returning id into v_id;

  return v_id;
end;
$function$;

revoke all on function public.record_trust_audit_event(uuid, text, text, text, text, text, uuid, jsonb) from public, anon;
grant execute on function public.record_trust_audit_event(uuid, text, text, text, text, text, uuid, jsonb) to authenticated;
grant execute on function public.record_trust_audit_event(uuid, text, text, text, text, text, uuid, jsonb) to service_role;

commit;
