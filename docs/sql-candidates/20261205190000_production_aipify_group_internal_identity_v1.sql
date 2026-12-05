-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_EXACT_OWNER_YES
-- Token: YES_PRODUCTION_AIPIFY_GROUP_INTERNAL_IDENTITY_V1_QBCQOIX
-- Environment: Production Core ONLY — qbcqoixhrvhnuwphefvw
-- Forbidden until separate exact YES: auto-apply · Staging replay · Stripe · email · UnoNight mutation
-- Prerequisite: Staging V1.1 PASS (auedugih) — identity isolation verified on Staging first
-- Purpose: Additive non-billable license + dedicated internal install for existing Aipify Group AS
--          customer/org AIP-000002 under platform company. No duplicate customer. No AIP-000003.
-- Does NOT enable bulk knowledge publication by itself (code gates require Production evidence + owner flip).

-- Existing Production IDs (read-only probes 2026-12-05):
-- platform company: 2697c432-d03d-44f6-839c-66200fd20b55 slug=aipify is_platform=true
-- customer/org:     97a4bbcd-a223-47bd-9a3e-eadab02aaf1c AIP-000002 slug=aipify-group / org slug=aipify
-- FORBIDDEN reuse:  cad9c228-… AIP-000003 Website Staging fixture
-- FORBIDDEN touch:  Unonight company 7126b75f-… / customer 32d748eb-…

-- Deterministic Production internal install + subscription IDs (new; not Staging clones):
-- installation: b1f1ce00-1157-4b11-9011-1de071f10001
-- subscription: b1f1ce00-5b65-4b11-9011-1de071f10002

do $$
declare
  v_platform_company_id uuid := '2697c432-d03d-44f6-839c-66200fd20b55';
  v_customer_id uuid := '97a4bbcd-a223-47bd-9a3e-eadab02aaf1c';
  v_install_id uuid := 'b1f1ce00-1157-4b11-9011-1de071f10001';
  v_subscription_id uuid := 'b1f1ce00-5b65-4b11-9011-1de071f10002';
  v_plan_id uuid;
  v_token text;
  v_token_hash text;
  v_existing_sub uuid;
  v_existing_install uuid;
  v_unonight uuid := '7126b75f-0cd9-4727-ab89-e7970df9a163';
  v_aip000003 uuid := 'cad9c228-1798-495f-9d73-823be6ca3546';
begin
  if not exists (
    select 1 from public.companies c
    where c.id = v_platform_company_id and c.slug = 'aipify' and coalesce(c.is_platform, false) = true
  ) then
    raise exception 'PLATFORM_COMPANY_GUARD_FAILED' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.customers c
    where c.id = v_customer_id
      and c.company_id = v_platform_company_id
      and c.customer_number = 'AIP-000002'
  ) then
    raise exception 'AIPIFY_GROUP_CUSTOMER_GUARD_FAILED' using errcode = 'P0001';
  end if;

  if v_customer_id = v_aip000003 then
    raise exception 'AIP000003_FORBIDDEN' using errcode = 'P0001';
  end if;

  if exists (select 1 from public.companies c where c.id = v_unonight and c.id = v_platform_company_id) then
    raise exception 'UNONIGHT_COLLISION' using errcode = 'P0001';
  end if;

  -- Ensure org row present (should already exist)
  if to_regprocedure('public._mta_sync_organization_from_customer(uuid)') is not null then
    perform public._mta_sync_organization_from_customer(v_customer_id);
  end if;

  if not exists (select 1 from public.organizations o where o.id = v_customer_id) then
    raise exception 'ORGANIZATION_MISSING' using errcode = 'P0001';
  end if;

  select p.id into v_plan_id from public.plans p where p.plan_key = 'enterprise' limit 1;
  if v_plan_id is null then
    raise exception 'ENTERPRISE_PLAN_MISSING' using errcode = 'P0001';
  end if;

  select s.id into v_existing_sub
  from public.subscriptions s
  where s.id = v_subscription_id
     or (s.customer_id = v_customer_id and s.provider = 'aipify_internal_non_billable')
  order by case when s.id = v_subscription_id then 0 else 1 end
  limit 1;

  if v_existing_sub is null then
    insert into public.subscriptions (
      id, customer_id, plan_id, plan_key, plan_name, plan_type, status, billing_cycle,
      price_amount, currency, max_users, max_installations, max_domains, provider,
      license_service_status, current_period_start, trial_starts_at
    ) values (
      v_subscription_id, v_customer_id, v_plan_id, 'enterprise', 'Aipify Internal Non-billable',
      'enterprise', 'active', 'lifetime', 0, 'NOK', 1000, 1, 1, 'aipify_internal_non_billable',
      'active', now(), now()
    );
  else
    update public.subscriptions s set
      plan_id = v_plan_id,
      plan_key = 'enterprise',
      plan_name = 'Aipify Internal Non-billable',
      plan_type = 'enterprise',
      status = 'active',
      billing_cycle = 'lifetime',
      price_amount = 0,
      provider = 'aipify_internal_non_billable',
      license_service_status = 'active',
      max_users = greatest(coalesce(s.max_users, 0), 1000),
      max_installations = greatest(coalesce(s.max_installations, 0), 1),
      max_domains = greatest(coalesce(s.max_domains, 0), 1)
    where s.id = v_existing_sub;
  end if;

  -- Keep organization_app_license_state active if table exists
  if to_regclass('public.organization_app_license_state') is not null then
    insert into public.organization_app_license_state (organization_id, license_type, app_license_status)
    values (v_customer_id, 'enterprise', 'active')
    on conflict (organization_id) do update set
      app_license_status = 'active',
      updated_at = now();
  end if;

  select i.id into v_existing_install
  from public.installations i
  where i.id = v_install_id
     or (
       i.company_id = v_platform_company_id
       and i.customer_id = v_customer_id
       and i.environment_type = 'internal'
       and i.revoked_at is null
     )
  order by case when i.id = v_install_id then 0 else 1 end
  limit 1;

  if v_existing_install is null then
    if to_regprocedure('public.generate_installation_token()') is null
       or to_regprocedure('public.hash_installation_token(text)') is null then
      raise exception 'INSTALL_TOKEN_HELPERS_MISSING' using errcode = 'P0001';
    end if;
    v_token := public.generate_installation_token();
    v_token_hash := public.hash_installation_token(v_token);

    insert into public.installations (
      id, company_id, customer_id, system_type, status, installation_token_hash,
      name, site_url, environment_type, provisioning_status, installed_at, activated_at
    ) values (
      v_install_id, v_platform_company_id, v_customer_id, 'custom', 'active', v_token_hash,
      'Aipify Group AS Internal', 'https://app.aipify.ai', 'internal', 'completed', now(), now()
    );
    -- Raw token intentionally not returned / not stored in cleartext columns.
  else
    update public.installations i set
      company_id = v_platform_company_id,
      customer_id = v_customer_id,
      status = 'active',
      environment_type = 'internal',
      revoked_at = null,
      site_url = coalesce(nullif(btrim(i.site_url), ''), 'https://app.aipify.ai'),
      updated_at = now()
    where i.id = v_existing_install;
  end if;

  if exists (
    select 1 from public.installations i
    join public.companies c on c.id = i.company_id
    where i.customer_id = v_customer_id
      and i.environment_type = 'internal'
      and i.revoked_at is null
      and (c.id = v_unonight or coalesce(c.is_platform, false) = false)
  ) then
    raise exception 'INTERNAL_INSTALL_ON_CUSTOMER_OR_UNONIGHT' using errcode = 'P0001';
  end if;

  raise notice 'AIPIFY_INTERNAL_IDENTITY_PRODUCTION_OK customer=%', v_customer_id;
end;
$$;
