-- AIPIFY_COMMERCE_INTEGRATION_CENTER_V1 — PHASE B STAGING RPC CANDIDATE
-- Target: Staging ONLY auedugihkduoaikfusqe
-- STATUS: CANDIDATE — DO NOT APPLY without CIC_V1_PHASE_B_STAGING_RPC_YES=1
-- Depends on commerce_integration_* tables (Staging schema already applied).
-- Fail-closed via _presence_tenant_for_auth(); never returns credential_ref plaintext.

BEGIN;

CREATE OR REPLACE FUNCTION public.list_commerce_integration_connections(
  p_program_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  v_tenant := public._presence_tenant_for_auth();
  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF p_program_id IS NULL THEN
    RAISE EXCEPTION 'program_required';
  END IF;

  RETURN COALESCE(
    (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', c.id,
          'provider', c.provider,
          'externalAccountId', c.external_account_id,
          'externalAccountLabel', c.external_account_label,
          'domain', c.domain,
          'environment', c.environment,
          'status', c.status,
          'credentialStored', (c.credential_ref IS NOT NULL),
          'scopes', to_jsonb(c.scopes),
          'verifiedAt', c.verified_at,
          'lastSuccessAt', c.last_success_at,
          'errorClass', c.error_class
        )
        ORDER BY c.updated_at DESC
      )
      FROM public.commerce_integration_connections c
      WHERE c.tenant_id = v_tenant
        AND c.program_id = p_program_id
    ),
    '[]'::jsonb
  );
END;
$$;

REVOKE ALL ON FUNCTION public.list_commerce_integration_connections(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_commerce_integration_connections(uuid) TO authenticated;

COMMIT;
