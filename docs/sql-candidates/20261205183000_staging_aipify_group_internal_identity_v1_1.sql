-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_EXACT_OWNER_YES
-- Token: YES_STAGING_AIPIFY_GROUP_INTERNAL_IDENTITY_V1_1_AUEDUGIH
-- Supersedes: YES_STAGING_AIPIFY_GROUP_INTERNAL_IDENTITY_V1_AUEDUGIH
--   File 20261205180000_staging_aipify_group_internal_identity_v1.sql
--   SHA256 fe6fd6d55eb8567651b98e3a8d6e393ce9f40aeac9c703eaca1f711c1c7a1c0a — DO NOT APPLY
-- Reason held: Staging subscriptions.max_users is NOT NULL; V1 inserted null and aborted cleanly.
-- Environment: Staging Core ONLY — auedugihkduoaikfusqe
-- Forbidden: Production qbcqoixhrvhnuwphefvw · Stripe · email · auth create · UnoNight mutation
-- Purpose: Additive Aipify Group AS internal customer/org + non-billable Core license +
--          dedicated internal installation identity for Platform Knowledge / six Kompis audiences.
-- Duplicate-safe: reuses existing platform company; skips if identity already present.
-- Does NOT enable bulk knowledge publication.
-- V1.1 delta: max_users=1000 (Staging NOT NULL); max_installations=1; max_domains=1.

-- Deterministic Staging IDs (NOT Production clones)
-- platform company (existing read-only probe): 2d77cb52-2f26-413d-846f-633a0a83d3b0
-- customer/org: a0f1ce00-5a6e-4a11-9c01-1de071f1ca7e
-- installation: a0f1ce00-1157-4a11-9011-1de071f10001
-- subscription: a0f1ce00-5b65-4a11-9011-1de071f10002

do $$
declare
  v_platform_company_id uuid := '2d77cb52-2f26-413d-846f-633a0a83d3b0';
  v_customer_id uuid := 'a0f1ce00-5a6e-4a11-9c01-1de071f1ca7e';
  v_install_id uuid := 'a0f1ce00-1157-4a11-9011-1de071f10001';
  v_subscription_id uuid := 'a0f1ce00-5b65-4a11-9011-1de071f10002';
  v_plan_id uuid;
  v_customer_number text;
  v_existing_customer uuid;
  v_existing_install uuid;
  v_existing_sub uuid;
  v_unonight_hits int;
begin
  -- Guard: platform company must exist and be is_platform=true
  if not exists (
    select 1
    from public.companies c
    where c.id = v_platform_company_id
      and c.slug = 'aipify'
      and coalesce(c.is_platform, false) = true
  ) then
    raise exception 'PLATFORM_COMPANY_GUARD_FAILED' using errcode = 'P0001';
  end if;

  -- Guard: never attach to UnoNight / customer fixture companies
  select count(*)::int
  into v_unonight_hits
  from public.companies c
  where lower(c.slug) = 'unonight'
     or lower(c.name) like '%unonight%';

  if exists (
    select 1
    from public.installations i
    where i.id = v_install_id
      and i.company_id is distinct from v_platform_company_id
  ) then
    raise exception 'INSTALL_ID_COLLISION_FOREIGN_COMPANY' using errcode = 'P0001';
  end if;

  -- Idempotent customer under platform company
  select c.id
  into v_existing_customer
  from public.customers c
  where c.id = v_customer_id
     or (
       c.company_id = v_platform_company_id
       and lower(coalesce(c.slug, '')) = 'aipify-group'
     )
  limit 1;

  if v_existing_customer is null then
    if to_regclass('public.customer_number_seq') is not null
       and to_regprocedure('public.format_customer_number(bigint)') is not null then
      v_customer_number := public.format_customer_number(nextval('public.customer_number_seq'));
    else
      v_customer_number := 'AIP-STG-INTERNAL-001';
    end if;

    -- Avoid unique collision on customer_number
    if exists (
      select 1 from public.customers c where c.customer_number = v_customer_number
    ) then
      v_customer_number := 'AIP-STG-INT-' || substr(replace(v_customer_id::text, '-', ''), 1, 10);
    end if;

    insert into public.customers (
      id,
      company_id,
      customer_number,
      customer_type,
      company_name,
      organization_number,
      email,
      country,
      language,
      status,
      environment_type,
      slug,
      timezone,
      updated_at,
      created_at
    ) values (
      v_customer_id,
      v_platform_company_id,
      v_customer_number,
      'company',
      'Aipify Group AS',
      'INT-AIPIFY-GROUP-AS-INTERNAL',
      'internal-identity+staging@noreply.aipify.internal',
      'XX',
      'en',
      'active',
      'internal',
      'aipify-group',
      'UTC',
      now(),
      now()
    );
  else
    v_customer_id := v_existing_customer;

    update public.customers c
    set
      company_id = v_platform_company_id,
      company_name = coalesce(nullif(btrim(c.company_name), ''), 'Aipify Group AS'),
      organization_number = coalesce(
        nullif(btrim(c.organization_number), ''),
        'INT-AIPIFY-GROUP-AS-INTERNAL'
      ),
      status = 'active',
      environment_type = 'internal',
      slug = coalesce(nullif(btrim(c.slug), ''), 'aipify-group'),
      language = coalesce(nullif(btrim(c.language), ''), 'en'),
      timezone = coalesce(nullif(btrim(c.timezone), ''), 'UTC'),
      country = coalesce(nullif(btrim(c.country), ''), 'XX'),
      updated_at = now()
    where c.id = v_customer_id;
  end if;

  if to_regprocedure('public._mta_sync_organization_from_customer(uuid)') is null then
    raise exception 'MTA_SYNC_MISSING' using errcode = 'P0001';
  end if;

  perform public._mta_sync_organization_from_customer(v_customer_id);

  if not exists (select 1 from public.organizations o where o.id = v_customer_id) then
    raise exception 'ORGANIZATION_SYNC_FAILED' using errcode = 'P0001';
  end if;

  update public.organizations o
  set
    name = 'Aipify Group AS',
    slug = 'aipify-group',
    status = 'active',
    subscription_plan = 'enterprise',
    updated_at = now()
  where o.id = v_customer_id;

  -- Non-billable Core license via subscriptions (Staging has no organization_app_license_state /
  -- aipify_billing_license_links / create_platform_portal_customer_license).
  -- Commercial billable SKU RPCs are intentionally NOT used (they exclude platform company).
  select p.id
  into v_plan_id
  from public.plans p
  where p.plan_key = 'enterprise'
  limit 1;

  if v_plan_id is null then
    raise exception 'ENTERPRISE_PLAN_MISSING' using errcode = 'P0001';
  end if;

  select s.id
  into v_existing_sub
  from public.subscriptions s
  where s.id = v_subscription_id
     or s.customer_id = v_customer_id
  order by case when s.id = v_subscription_id then 0 else 1 end
  limit 1;

  if v_existing_sub is null then
    insert into public.subscriptions (
      id,
      customer_id,
      plan_id,
      plan_key,
      plan_name,
      plan_type,
      status,
      billing_cycle,
      price_amount,
      currency,
      max_users,
      max_installations,
      max_domains,
      provider,
      license_service_status,
      current_period_start,
      trial_starts_at
    ) values (
      v_subscription_id,
      v_customer_id,
      v_plan_id,
      'enterprise',
      'Aipify Internal Non-billable',
      'enterprise',
      'active',
      'lifetime',
      0,
      'NOK',
      1000,
      1,
      1,
      'aipify_internal_non_billable',
      'active',
      now(),
      now()
    );
  else
    update public.subscriptions s
    set
      customer_id = v_customer_id,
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

  -- Re-sync org after subscription so subscription_plan reflects enterprise
  perform public._mta_sync_organization_from_customer(v_customer_id);

  select i.id
  into v_existing_install
  from public.installations i
  where i.id = v_install_id
     or (
       i.company_id = v_platform_company_id
       and i.customer_id = v_customer_id
       and i.revoked_at is null
     )
  order by case when i.id = v_install_id then 0 else 1 end
  limit 1;

  if v_existing_install is null then
    insert into public.installations (
      id,
      company_id,
      customer_id,
      site_url,
      status,
      environment_type,
      revoked_at
    ) values (
      v_install_id,
      v_platform_company_id,
      v_customer_id,
      'https://app.aipify.ai',
      'active',
      'internal',
      null
    );
    v_existing_install := v_install_id;
  else
    update public.installations i
    set
      company_id = v_platform_company_id,
      customer_id = v_customer_id,
      site_url = coalesce(nullif(btrim(i.site_url), ''), 'https://app.aipify.ai'),
      status = 'active',
      environment_type = 'internal',
      revoked_at = null
    where i.id = v_existing_install;
  end if;

  -- Separation assertions (fail closed inside the same transaction)
  if exists (
    select 1
    from public.installations i
    join public.companies c on c.id = i.company_id
    where i.id = v_existing_install
      and (
        lower(c.slug) = 'unonight'
        or coalesce(c.is_platform, false) = false
      )
  ) then
    raise exception 'INSTALL_ATTACHED_TO_CUSTOMER_OR_UNONIGHT' using errcode = 'P0001';
  end if;

  if not exists (
    select 1
    from public.installations i
    where i.company_id = v_platform_company_id
      and i.customer_id = v_customer_id
      and i.status = 'active'
      and i.environment_type = 'internal'
      and i.revoked_at is null
  ) then
    raise exception 'INTERNAL_INSTALL_MISSING_AFTER_UPSERT' using errcode = 'P0001';
  end if;

  raise notice 'AIPIFY_INTERNAL_IDENTITY_STAGING_OK customer=% install_platform_company=% unonight_companies_seen=%',
    v_customer_id, v_platform_company_id, v_unonight_hits;
end;
$$;
