-- AIPIFY_COMMERCE_INTEGRATION_CENTER_V1 — PHASE B STAGING SCHEMA CANDIDATE
-- Target: Staging ONLY auedugihkduoaikfusqe
-- STATUS: CANDIDATE — DO NOT APPLY without exact owner YES token CIC_V1_PHASE_B_STAGING_SCHEMA_YES=1
-- Additive, nondestructive. No seeds. No Production writes. No grants to anon.
-- Credential material: opaque credential_ref only — secrets stay in existing vault patterns.

BEGIN;

CREATE TABLE IF NOT EXISTS public.commerce_integration_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  program_id uuid NOT NULL,
  provider text NOT NULL,
  external_account_id text NOT NULL,
  external_account_label text NOT NULL DEFAULT '',
  domain text,
  environment text NOT NULL CHECK (environment IN ('test', 'live')),
  status text NOT NULL CHECK (
    status IN (
      'available',
      'not_connected',
      'pending_approval',
      'testing',
      'connected',
      'syncing',
      'needs_attention',
      'disconnected',
      'unavailable'
    )
  ),
  credential_ref text,
  scopes text[] NOT NULL DEFAULT '{}',
  verified_at timestamptz,
  last_success_at timestamptz,
  next_sync_at timestamptz,
  error_class text,
  sync_cursor text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, program_id, provider, external_account_id, environment)
);

CREATE TABLE IF NOT EXISTS public.commerce_integration_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id uuid NOT NULL REFERENCES public.commerce_integration_connections (id),
  provider text NOT NULL,
  provider_event_id text NOT NULL,
  canonical_type text NOT NULL,
  occurred_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  schema_version integer NOT NULL DEFAULT 1,
  payload_fingerprint text NOT NULL,
  verification_result text NOT NULL,
  processing_status text NOT NULL,
  correlation_id text NOT NULL,
  UNIQUE (provider, connection_id, provider_event_id)
);

CREATE TABLE IF NOT EXISTS public.commerce_integration_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  connection_id uuid NOT NULL REFERENCES public.commerce_integration_connections (id),
  provider text NOT NULL,
  external_product_id text NOT NULL,
  external_variant_id text,
  canonical_product_id text NOT NULL,
  title text NOT NULL,
  description text,
  image_url text,
  sku text,
  currency char(3) NOT NULL,
  price_minor bigint NOT NULL CHECK (price_minor >= 0),
  status text NOT NULL,
  source_version text NOT NULL,
  sales_eligible boolean NOT NULL DEFAULT false,
  local_overrides jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS commerce_integration_products_ext_uidx
  ON public.commerce_integration_products (
    connection_id,
    external_product_id,
    COALESCE(external_variant_id, '')
  );

CREATE INDEX IF NOT EXISTS commerce_integration_connections_tenant_idx
  ON public.commerce_integration_connections (tenant_id, program_id);

CREATE INDEX IF NOT EXISTS commerce_integration_events_connection_idx
  ON public.commerce_integration_events (connection_id, received_at DESC);

CREATE INDEX IF NOT EXISTS commerce_integration_products_tenant_idx
  ON public.commerce_integration_products (tenant_id, connection_id);

ALTER TABLE public.commerce_integration_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commerce_integration_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commerce_integration_products ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.commerce_integration_connections FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.commerce_integration_events FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.commerce_integration_products FROM PUBLIC, anon, authenticated;

-- RPCs intentionally omitted in this candidate until auth helpers are bound in a follow-up YES.
-- Reads/writes must go through security definer functions with tenant checks (fail-closed).

COMMIT;
