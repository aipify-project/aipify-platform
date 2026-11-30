-- V25 Domain License capacity truth (APPROVAL REQUIRED — not applied)
-- Target Production Core: qbcqoixhrvhnuwphefvw only
-- Purpose:
--   1) Exclude synthetic *.aipify.app bootstrap hosts from used slot count
--   2) Prefer a real customer domain as primary; do not invent *.aipify.app when a real host exists
--   3) Keep purchase_domain_license from silently minting paid slots (Agent 1 fulfillment only)
-- Does NOT mutate pool quantities in this file — pool repair is a separate YES token.

create or replace function public._dl505_is_synthetic_domain(p_domain text)
returns boolean
language sql
immutable
as $$
  select coalesce(lower(trim(p_domain)), '') like '%.aipify.app';
$$;

create or replace function public._dl505_license_summary(p_org_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_included int;
  v_purchased int;
  v_used int;
begin
  perform public._dl505_ensure_license_pool(p_org_id);
  select included_licenses, purchased_licenses
  into v_included, v_purchased
  from public.organization_domain_license_pool where organization_id = p_org_id;

  select count(*)::int into v_used
  from public.organization_domains
  where organization_id = p_org_id
    and domain_status in ('pending', 'active')
    and not public._dl505_is_synthetic_domain(domain);

  return jsonb_build_object(
    'purchased', coalesce(v_included, 1) + coalesce(v_purchased, 0),
    'used', v_used,
    'available', greatest(0, coalesce(v_included, 1) + coalesce(v_purchased, 0) - v_used),
    'included', coalesce(v_included, 1),
    'purchased_additional', coalesce(v_purchased, 0)
  );
end;
$$;

create or replace function public._dl505_ensure_primary_domain(p_org_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_domain_id uuid;
begin
  select id into v_domain_id
  from public.organization_domains
  where organization_id = p_org_id
    and is_primary = true
    and not public._dl505_is_synthetic_domain(domain)
  limit 1;
  if v_domain_id is not null then return v_domain_id; end if;

  select id into v_domain_id
  from public.organization_domains
  where organization_id = p_org_id
    and domain_status in ('pending', 'active')
    and not public._dl505_is_synthetic_domain(domain)
  order by created_at asc
  limit 1;

  if v_domain_id is not null then
    update public.organization_domains
    set is_primary = false
    where organization_id = p_org_id and is_primary = true and id <> v_domain_id;

    update public.organization_domains
    set is_primary = true,
        license_status = coalesce(nullif(license_status, ''), 'included')
    where id = v_domain_id;
    return v_domain_id;
  end if;

  -- No real customer host yet — keep legacy bootstrap only as last resort.
  select id into v_domain_id
  from public.organization_domains
  where organization_id = p_org_id and is_primary = true
  limit 1;
  if v_domain_id is not null then return v_domain_id; end if;

  return null;
end;
$$;

-- Fail closed: purchase increments require Agent 1 fulfillment YES — block free mint.
create or replace function public.perform_domain_license_action(
  p_action_type text,
  p_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_domain_id uuid;
  v_summary jsonb;
  v_domain text;
  v_platform text;
begin
  perform public._bde_require_admin();
  v_org_id := public._presence_tenant_for_auth();
  perform public._dl505_ensure_license_pool(v_org_id);
  v_summary := public._dl505_license_summary(v_org_id);

  if p_action_type = 'create_domain' then
    if (v_summary->>'available')::int <= 0 then
      raise exception 'No available Domain License — purchase Additional Domain License in Marketplace';
    end if;

    v_domain := lower(trim(coalesce(p_payload->>'domain', '')));
    if v_domain = '' then raise exception 'Domain name required'; end if;
    if public._dl505_is_synthetic_domain(v_domain) then
      raise exception 'Synthetic Aipify hostnames cannot be registered as customer domains';
    end if;
    v_platform := coalesce(p_payload->>'connected_platform', 'custom_website');

    insert into public.organization_domains (
      organization_id, domain, display_name, domain_status, connected_platform,
      verification_status, license_status, is_primary
    ) values (
      v_org_id, v_domain, coalesce(p_payload->>'display_name', v_domain), 'pending', v_platform,
      'pending',
      case when (v_summary->>'used')::int = 0 then 'included' else 'licensed' end,
      false
    )
    returning id into v_domain_id;

    perform public._dl505_log(v_org_id, v_domain_id, 'domain_created', null, 'Domain added — pending verification', p_payload);
    return jsonb_build_object('ok', true, 'domain_id', v_domain_id, 'message', 'Domain added');

  elsif p_action_type = 'activate_domain' then
    v_domain_id := (p_payload->>'domain_id')::uuid;
    update public.organization_domains
    set domain_status = 'active', verification_status = 'verified', verified_at = coalesce(verified_at, now()), updated_at = now()
    where id = v_domain_id and organization_id = v_org_id;
    perform public._dl505_log(v_org_id, v_domain_id, 'domain_activated', null, 'Domain activated', p_payload);
    return jsonb_build_object('ok', true);

  elsif p_action_type = 'remove_domain' then
    v_domain_id := (p_payload->>'domain_id')::uuid;
    if exists (select 1 from public.organization_domains where id = v_domain_id and organization_id = v_org_id and is_primary) then
      raise exception 'Primary domain cannot be removed';
    end if;
    update public.organization_domains set domain_status = 'removed', updated_at = now()
    where id = v_domain_id and organization_id = v_org_id;
    perform public._dl505_log(v_org_id, v_domain_id, 'domain_removed', null, 'Domain removed', p_payload);
    return jsonb_build_object('ok', true);

  elsif p_action_type = 'purchase_domain_license' then
    -- Agent 1 owns paid fulfillment. Do not increment pool from APP action alone.
    raise exception 'Domain license purchase requires authorized commerce fulfillment';

  elsif p_action_type = 'assign_user' then
    v_domain_id := (p_payload->>'domain_id')::uuid;
    insert into public.domain_user_assignments (organization_id, domain_id, user_id, assignment_role)
    values (v_org_id, v_domain_id, (p_payload->>'user_id')::uuid, coalesce(p_payload->>'assignment_role', 'member'))
    on conflict (organization_id, domain_id, user_id) do update set assignment_role = excluded.assignment_role;
    perform public._dl505_log(v_org_id, v_domain_id, 'user_assigned', null, 'User assigned to domain', p_payload);
    return jsonb_build_object('ok', true);
  end if;

  return jsonb_build_object('ok', false, 'error', 'Unknown action');
end;
$$;
