-- SQL CANDIDATE — NOT APPLIED — REQUIRES SEPARATE OWNER YES
-- Fail-closed identity for Platform Support detail.
-- customer_id only when exactly one customers row for the ticket company.
-- product_label stays null until a proven entitlement display-name join exists
-- (license_type / related_module free text must not be shown as product).
-- avatar_url stays null until a verified avatar column is authorized.
-- Target: Production qbcqoixhrvhnuwphefvw.
-- Grants: authenticated + service_role; revoke public/anon.

create or replace function public.get_platform_support_ticket_identity(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company uuid;
  v_company_name text;
  v_customer_id uuid;
  v_customer_count integer := 0;
begin
  perform public._ppsf258_require_platform_access();
  if p_id is null then
    raise exception 'invalid argument';
  end if;

  select r.company_id, c.name
    into v_company, v_company_name
  from public.app_portal_support_requests r
  join public.companies c on c.id = r.company_id
  where r.id = p_id;
  if v_company is null then
    return jsonb_build_object('ok', false, 'found', false);
  end if;

  select count(*)::integer, min(cu.id)
    into v_customer_count, v_customer_id
  from public.customers cu
  where cu.company_id = v_company;

  return jsonb_build_object(
    'ok', true,
    'found', true,
    'customer_id', case when v_customer_count = 1 then v_customer_id else null end,
    'organization_name', v_company_name,
    'product_label', null,
    'avatar_url', null,
    'identity_complete', v_customer_count = 1
  );
end;
$$;

revoke all on function public.get_platform_support_ticket_identity(uuid) from public, anon;
grant execute on function public.get_platform_support_ticket_identity(uuid) to authenticated, service_role;
