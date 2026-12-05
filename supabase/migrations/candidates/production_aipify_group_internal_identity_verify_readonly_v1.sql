-- READ-ONLY Production verify for Aipify Group AS internal identity V1
-- Safe to re-run. No writes.

select jsonb_build_object(
  'project_expectation', 'qbcqoixhrvhnuwphefvw',
  'platform_company', (
    select jsonb_build_object('id', id, 'slug', slug, 'is_platform', is_platform)
    from public.companies where id = '2697c432-d03d-44f6-839c-66200fd20b55'
  ),
  'aipify_group_customer', (
    select jsonb_build_object(
      'id', id, 'customer_number', customer_number, 'slug', slug, 'company_id', company_id, 'company_name', company_name
    )
    from public.customers where id = '97a4bbcd-a223-47bd-9a3e-eadab02aaf1c'
  ),
  'internal_subscription', (
    select jsonb_build_object(
      'id', id, 'provider', provider, 'status', status, 'license_service_status', license_service_status,
      'plan_key', plan_key, 'price_amount', price_amount
    )
    from public.subscriptions
    where customer_id = '97a4bbcd-a223-47bd-9a3e-eadab02aaf1c'
      and provider = 'aipify_internal_non_billable'
    limit 1
  ),
  'internal_installation', (
    select jsonb_build_object(
      'id', id, 'company_id', company_id, 'customer_id', customer_id, 'status', status,
      'environment_type', environment_type, 'site_url', site_url, 'revoked_at', revoked_at
    )
    from public.installations
    where id = 'b1f1ce00-1157-4b11-9011-1de071f10001'
       or (
         company_id = '2697c432-d03d-44f6-839c-66200fd20b55'
         and customer_id = '97a4bbcd-a223-47bd-9a3e-eadab02aaf1c'
         and environment_type = 'internal'
         and revoked_at is null
       )
    limit 1
  ),
  'separation', jsonb_build_object(
    'unonight_installs', (
      select count(*)::int from public.installations i
      join public.companies c on c.id = i.company_id
      where lower(c.slug) = 'unonight'
    ),
    'aip000003_not_used_as_internal', (
      select not exists (
        select 1 from public.installations i
        where i.customer_id = 'cad9c228-1798-495f-9d73-823be6ca3546'
          and i.environment_type = 'internal'
          and i.revoked_at is null
      )
    ),
    'platform_internal_active_installs', (
      select count(*)::int from public.installations i
      join public.companies c on c.id = i.company_id
      where coalesce(c.is_platform, false) = true
        and i.environment_type = 'internal'
        and i.status = 'active'
        and i.revoked_at is null
    )
  )
) as verify;
