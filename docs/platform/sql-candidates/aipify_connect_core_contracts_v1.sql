-- =============================================================================
-- PREPARED_ONLY — Aipify Connect Core contracts durable storage V1 (additive)
-- DO NOT APPLY to Local / Staging / Production without a separate named owner
-- apply YES that cites this exact file path and the FULL SHA-256 of these bytes.
--
-- Purpose:
--   1) Event idempotency / dedupe store (tenant + provider + connection scoped)
--   2) Sync checkpoint store
--   3) Connect shared job queue (capability-tagged; not activated by this SQL alone)
--
-- Non-goals:
--   - Does not activate robots or cron
--   - Does not replace companion_queue_* tables or RPCs
--   - Does not replace app_portal_integration_credential_vault
--   - Does not create a parallel billing engine or knowledge store
--   - Does not touch auth / MFA / Stripe
--
-- Activation remains code-gated: CONNECT_ROBOTS_ACTIVATED = false until a later package.
-- =============================================================================

begin;

create table if not exists public.connect_event_dedupe (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  provider_id text not null,
  connection_id text not null,
  provider_event_id text not null,
  idempotency_key text not null,
  payload_fingerprint text not null,
  canonical_type text not null,
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint connect_event_dedupe_idempotency_unique unique (tenant_id, idempotency_key)
);

create index if not exists connect_event_dedupe_connection_idx
  on public.connect_event_dedupe (tenant_id, provider_id, connection_id);

create table if not exists public.connect_sync_checkpoints (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  provider_id text not null,
  connection_id text not null,
  resource_kind text not null,
  cursor text,
  last_success_at timestamptz,
  revision bigint not null default 0,
  has_more boolean not null default true,
  next_cursor text,
  page_size integer,
  deletion_policy text not null default 'reconcile_missing',
  recovery_mode text not null default 'resume_cursor',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint connect_sync_checkpoints_scope_unique
    unique (tenant_id, provider_id, connection_id, resource_kind)
);

create table if not exists public.connect_jobs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  provider_id text not null,
  connection_id text not null,
  installation_id text,
  capability text not null,
  trigger_type text not null,
  status text not null default 'queued',
  attempt integer not null default 0,
  max_attempts integer not null default 3,
  lease_owner text,
  lease_expires_at timestamptz,
  cancel_requested boolean not null default false,
  dead_letter boolean not null default false,
  rate_limit_key text not null,
  last_error_code text,
  payload jsonb not null default '{}'::jsonb,
  enqueued_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint connect_jobs_capability_check check (
    capability in (
      'discovery',
      'knowledge',
      'synchronization',
      'integration',
      'tracking',
      'health',
      'billing'
    )
  )
);

create index if not exists connect_jobs_claim_idx
  on public.connect_jobs (status, lease_expires_at, capability)
  where dead_letter = false and cancel_requested = false;

alter table public.connect_event_dedupe enable row level security;
alter table public.connect_sync_checkpoints enable row level security;
alter table public.connect_jobs enable row level security;

revoke all on public.connect_event_dedupe from public, anon, authenticated;
revoke all on public.connect_sync_checkpoints from public, anon, authenticated;
revoke all on public.connect_jobs from public, anon, authenticated;

-- Reads/writes only via future security definer RPCs (not created in this candidate).
-- Tenant isolation must be enforced inside those RPCs using authorized connection context.

comment on table public.connect_event_dedupe is
  'Connect event idempotency — PREPARED_ONLY until owner YES + RPC layer ships.';
comment on table public.connect_sync_checkpoints is
  'Connect sync checkpoints — do not advance on failed processing (enforced in app contracts + RPCs).';
comment on table public.connect_jobs is
  'Connect shared job queue — capability tags only; robots not activated by DDL.';

commit;
