-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- CIC webhook verify material (service_role) for unauthenticated provider webhooks.
-- Does not change authenticated APP vault test path.
-- Never returns plaintext in logs; caller decrypts server-side only.

create or replace function public.get_cic_webhook_verify_material(p_connection_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_connection public.app_portal_integration_connections;
  v_payload text;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  if p_connection_id is null then
    raise exception 'connection_required' using errcode = 'P0001';
  end if;

  select * into v_connection
  from public.app_portal_integration_connections c
  where c.id = p_connection_id;

  if v_connection.id is null then
    raise exception 'connection_not_found' using errcode = 'P0001';
  end if;

  if v_connection.provider_key not in ('shopify', 'woocommerce') then
    raise exception 'provider_not_cic' using errcode = 'P0001';
  end if;

  select v.encrypted_payload into v_payload
  from public.app_portal_integration_credential_vault v
  where v.connection_id = v_connection.id
    and v.revoked_at is null
  order by v.created_at desc
  limit 1;

  return jsonb_build_object(
    'provider_key', v_connection.provider_key,
    'company_id', v_connection.company_id,
    'encrypted_payload', v_payload,
    'access_summary', v_connection.access_summary,
    'approved_scopes', v_connection.approved_scopes,
    'expected_organization_id', v_connection.access_summary->>'organization_id'
  );
end;
$$;

revoke all on function public.get_cic_webhook_verify_material(uuid) from public, anon, authenticated;
grant execute on function public.get_cic_webhook_verify_material(uuid) to service_role;
