-- READ-ONLY postflight / preflight for Staging Aipify Group AS internal identity V1.1
-- Safe to re-run. No writes.

select jsonb_build_object(
  'project_expectation', 'auedugihkduoaikfusqe',
  'platform_company', (
    select jsonb_build_object(
      'id', c.id, 'slug', c.slug, 'is_platform', c.is_platform, 'name', c.name
    )
    from public.companies c
    where c.id = '2d77cb52-2f26-413d-846f-633a0a83d3b0'
  ),
  'internal_customer', (
    select jsonb_build_object(
      'id', c.id,
      'slug', c.slug,
      'company_id', c.company_id,
      'company_name', c.company_name,
      'customer_number', c.customer_number,
      'organization_number', c.organization_number,
      'environment_type', c.environment_type,
      'status', c.status
    )
    from public.customers c
    where c.id = 'a0f1ce00-5a6e-4a11-9c01-1de071f1ca7e'
       or (
         c.company_id = '2d77cb52-2f26-413d-846f-633a0a83d3b0'
         and lower(coalesce(c.slug, '')) = 'aipify-group'
       )
    limit 1
  ),
  'internal_organization', (
    select jsonb_build_object('id', o.id, 'name', o.name, 'slug', o.slug, 'status', o.status, 'subscription_plan', o.subscription_plan)
    from public.organizations o
    where o.id = 'a0f1ce00-5a6e-4a11-9c01-1de071f1ca7e'
       or lower(o.slug) = 'aipify-group'
    limit 1
  ),
  'internal_subscription', (
    select jsonb_build_object(
      'id', s.id,
      'customer_id', s.customer_id,
      'plan_key', s.plan_key,
      'plan_type', s.plan_type,
      'status', s.status,
      'provider', s.provider,
      'license_service_status', s.license_service_status,
      'price_amount', s.price_amount,
      'billing_cycle', s.billing_cycle
    )
    from public.subscriptions s
    where s.id = 'a0f1ce00-5b65-4a11-9011-1de071f10002'
       or (
         s.customer_id = 'a0f1ce00-5a6e-4a11-9c01-1de071f1ca7e'
         and s.provider = 'aipify_internal_non_billable'
       )
    limit 1
  ),
  'internal_installation', (
    select jsonb_build_object(
      'id', i.id,
      'company_id', i.company_id,
      'customer_id', i.customer_id,
      'status', i.status,
      'environment_type', i.environment_type,
      'site_url', i.site_url,
      'revoked_at', i.revoked_at
    )
    from public.installations i
    where i.id = 'a0f1ce00-1157-4a11-9011-1de071f10001'
       or (
         i.company_id = '2d77cb52-2f26-413d-846f-633a0a83d3b0'
         and i.customer_id = 'a0f1ce00-5a6e-4a11-9c01-1de071f1ca7e'
         and i.revoked_at is null
       )
    limit 1
  ),
  'separation', jsonb_build_object(
    'platform_company_install_count', (
      select count(*)::int
      from public.installations i
      join public.companies c on c.id = i.company_id
      where coalesce(c.is_platform, false) = true
        and i.revoked_at is null
        and i.status = 'active'
    ),
    'unonight_companies', (
      select count(*)::int from public.companies c where lower(c.slug) = 'unonight'
    ),
    'fixture_customer_installs_untouched', (
      select count(*)::int
      from public.installations i
      where i.id in (
        '11111111-1111-4111-8111-111111111111',
        '33333333-3333-4333-8333-333333333333'
      )
        and i.status = 'active'
    ),
    'internal_install_not_on_fixture_company', (
      select not exists (
        select 1
        from public.installations i
        where i.id = 'a0f1ce00-1157-4a11-9011-1de071f10001'
          and i.company_id in (
            'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
            'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
          )
      )
    )
  ),
  'knowledge_leak_surface_counts', jsonb_build_object(
    'knowledge_evolution_articles', (
      select count(*)::int from public.knowledge_evolution_articles
    ),
    'knowledge_evolution_drafts', (
      select count(*)::int from public.knowledge_evolution_articles where workflow_status = 'draft'
    ),
    'tenant_public_companion_faq_items', (
      select count(*)::int from public.tenant_public_companion_faq_items
    )
  ),
  'gates_ready_when', jsonb_build_object(
    'INTERNAL_LICENSE_VERIFIED', 'internal customer + active non-billable subscription provider=aipify_internal_non_billable',
    'INSTALLATION_ISOLATION_VERIFIED', 'active internal install on platform company; fixture/UnoNight untouched',
    'KNOWLEDGE_DISTRIBUTION_VERIFIED', 'code contract PASS + Staging actor runner PASS (separate)'
  )
) as verify;
