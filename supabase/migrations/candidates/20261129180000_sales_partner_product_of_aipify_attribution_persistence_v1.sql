-- CANDIDATE ONLY — DO NOT APPLY without separate owner YES.
-- Sales Partner Product of Aipify attribution persistence (Agent 4).
-- Fail-closed until AIPIFY.SALES_PARTNER.PRODUCT_OF_AIPIFY.ATTRIBUTION.PERSISTENCE.YES.
-- Stores hashed attribution only — never raw buyer PII in this table.
-- SHA256 of this file body is recorded in the V5 YES pack when activated.

-- Expected activation note (owner fills):
-- YES_REF:
-- APPLIED_AT:
-- APPLIED_BY:

BEGIN;

CREATE TABLE IF NOT EXISTS public.sales_partner_product_of_aipify_attribution_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  program_key text NOT NULL DEFAULT 'tenant_commercial',
  product_key text NOT NULL,
  seller_id_hash text,
  click_id text NOT NULL,
  session_hash text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  landing_path text,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sp_poa_attr_click_id_unique UNIQUE (organization_id, click_id)
);

CREATE INDEX IF NOT EXISTS sp_poa_attr_org_occurred_idx
  ON public.sales_partner_product_of_aipify_attribution_events (organization_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS sp_poa_attr_org_product_idx
  ON public.sales_partner_product_of_aipify_attribution_events (organization_id, product_key);

ALTER TABLE public.sales_partner_product_of_aipify_attribution_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.sales_partner_product_of_aipify_attribution_events FROM PUBLIC;
REVOKE ALL ON TABLE public.sales_partner_product_of_aipify_attribution_events FROM anon;
REVOKE ALL ON TABLE public.sales_partner_product_of_aipify_attribution_events FROM authenticated;

-- No policies for anon/authenticated — writes only via security definer RPC after YES.

CREATE OR REPLACE FUNCTION public.record_sales_partner_product_of_aipify_click(
  p_organization_id uuid,
  p_product_key text,
  p_click_id text,
  p_seller_id_hash text DEFAULT NULL,
  p_session_hash text DEFAULT NULL,
  p_utm_source text DEFAULT NULL,
  p_utm_medium text DEFAULT NULL,
  p_utm_campaign text DEFAULT NULL,
  p_utm_content text DEFAULT NULL,
  p_landing_path text DEFAULT NULL,
  p_program_key text DEFAULT 'tenant_commercial'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
BEGIN
  -- Runtime gate: application layer must refuse until YES constant is true.
  -- This RPC is inert until app flips SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_PERSISTENCE_ACTIVATED.

  IF p_organization_id IS NULL OR nullif(trim(p_product_key), '') IS NULL OR nullif(trim(p_click_id), '') IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_input');
  END IF;

  INSERT INTO public.sales_partner_product_of_aipify_attribution_events (
    organization_id,
    program_key,
    product_key,
    seller_id_hash,
    click_id,
    session_hash,
    utm_source,
    utm_medium,
    utm_campaign,
    utm_content,
    landing_path
  ) VALUES (
    p_organization_id,
    coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial'),
    trim(p_product_key),
    nullif(trim(p_seller_id_hash), ''),
    trim(p_click_id),
    nullif(trim(p_session_hash), ''),
    nullif(trim(p_utm_source), ''),
    nullif(trim(p_utm_medium), ''),
    nullif(trim(p_utm_campaign), ''),
    nullif(trim(p_utm_content), ''),
    nullif(trim(p_landing_path), '')
  )
  ON CONFLICT (organization_id, click_id) DO NOTHING
  RETURNING id INTO v_id;

  IF v_id IS NULL THEN
    SELECT id INTO v_id
    FROM public.sales_partner_product_of_aipify_attribution_events
    WHERE organization_id = p_organization_id AND click_id = trim(p_click_id);
    RETURN jsonb_build_object('ok', true, 'idempotent', true, 'id', v_id);
  END IF;

  RETURN jsonb_build_object('ok', true, 'idempotent', false, 'id', v_id);
END;
$$;

REVOKE ALL ON FUNCTION public.record_sales_partner_product_of_aipify_click(
  uuid, text, text, text, text, text, text, text, text, text, text
) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_sales_partner_product_of_aipify_click(
  uuid, text, text, text, text, text, text, text, text, text, text
) FROM anon;
REVOKE ALL ON FUNCTION public.record_sales_partner_product_of_aipify_click(
  uuid, text, text, text, text, text, text, text, text, text, text
) FROM authenticated;

COMMIT;
