-- PREPARED_ONLY
-- APPLY_BLOCKED until the owner replies YES to this exact rollback file.
-- Restores the live Production mapper that requires a passed product
-- certificate before CSP approved/active/certified can keep GP approved.

do $$
begin
  raise exception 'APPLY_BLOCKED usb_keep_approved_seller_status_without_cert_v7_rollback';
end $$;

create or replace function public._usb_map_gp_status_from_csp(p_csp_partner_id uuid, p_product_key text default 'kompis_web'::text)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_status text;
  v_product_key text := lower(btrim(coalesce(p_product_key, 'kompis_web')));
  v_has_passed boolean := false;
  v_partner_status text;
  v_cert_status text;
  v_link_active boolean;
begin
  if p_csp_partner_id is null then
    return jsonb_build_object('ok', false, 'error', 'partner_id_required');
  end if;
  if v_product_key !~ '^[a-z0-9_]{2,40}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_product_key');
  end if;

  select status into v_status
  from public.csp_partner_profiles
  where id = p_csp_partner_id;

  if v_status is null then
    return jsonb_build_object('ok', false, 'error', 'partner_not_found');
  end if;

  select exists (
    select 1
    from public.csp_product_certifications c
    join public.csp_sales_products sp on sp.id = c.product_id
    where c.partner_id = p_csp_partner_id
      and c.status = 'passed'
      and sp.product_key = v_product_key
  ) into v_has_passed;

  if v_status in ('suspended', 'terminated', 'rejected') then
    v_partner_status := 'suspended';
    v_cert_status := case when v_has_passed then 'passed' else 'pending' end;
    v_link_active := false;
  elsif v_status in ('approved', 'active', 'certified') and v_has_passed then
    -- Certification is mirrored only from verified CSP product certification.
    v_partner_status := 'certified';
    v_cert_status := 'passed';
    v_link_active := true;
  else
    v_partner_status := 'certification_required';
    v_cert_status := case when v_has_passed then 'passed' else 'pending' end;
    v_link_active := false;
  end if;

  return jsonb_build_object(
    'ok', true,
    'csp_status', v_status,
    'product_key', v_product_key,
    'csp_product_cert_passed', v_has_passed,
    'partner_status', v_partner_status,
    'certification_status', v_cert_status,
    'link_active', v_link_active
  );
end;
$function$;
