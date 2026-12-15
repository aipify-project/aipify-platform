-- READ-ONLY: demo@aipify.ai + legal orgnr uniqueness for Aipify Demo workspace.
-- No writes.

select jsonb_build_object(
  'demo_auth', (
    select jsonb_build_object(
      'auth_id', au.id,
      'email', au.email,
      'email_confirmed_at', au.email_confirmed_at,
      'created_at', au.created_at,
      'public_user', (
        select jsonb_build_object(
          'id', u.id, 'company_id', u.company_id, 'role', u.role, 'status', u.status, 'full_name', u.full_name
        )
        from public.users u where u.auth_user_id = au.id limit 1
      ),
      'org_memberships', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'organization_id', ou.organization_id,
          'role', ou.role,
          'status', ou.status,
          'org_name', o.name,
          'org_slug', o.slug
        )), '[]'::jsonb)
        from public.organization_users ou
        join public.users u on u.id = ou.user_id
        left join public.organizations o on o.id = ou.organization_id
        where u.auth_user_id = au.id
      )
    )
    from auth.users au
    where lower(au.email) = 'demo@aipify.ai'
    limit 1
  ),
  'aip000002', (
    select jsonb_build_object(
      'id', c.id,
      'customer_number', c.customer_number,
      'slug', c.slug,
      'company_name', c.company_name,
      'organization_number', c.organization_number,
      'country', c.country,
      'email', c.email,
      'company_id', c.company_id,
      'company_slug', co.slug,
      'is_platform', coalesce(co.is_platform, false)
    )
    from public.customers c
    join public.companies co on co.id = c.company_id
    where c.id = '97a4bbcd-a223-47bd-9a3e-eadab02aaf1c'
  ),
  'aip000002_subscription_providers', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id, 'provider', s.provider, 'status', s.status, 'plan_key', s.plan_key, 'price_amount', s.price_amount
    ) order by s.created_at), '[]'::jsonb)
    from public.subscriptions s
    where s.customer_id = '97a4bbcd-a223-47bd-9a3e-eadab02aaf1c'
  ),
  'platform_company', (
    select jsonb_build_object('id', id, 'slug', slug, 'name', name, 'is_platform', is_platform)
    from public.companies
    where id = '2697c432-d03d-44f6-839c-66200fd20b55'
  ),
  'customer_orgnr_indexes', (
    select coalesce(jsonb_agg(jsonb_build_object('index', indexname, 'def', indexdef) order by indexname), '[]'::jsonb)
    from pg_indexes
    where schemaname = 'public'
      and tablename = 'customers'
      and indexdef ilike '%organization_number%'
  ),
  'customers_with_orgnr_sample', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id,
      'customer_number', c.customer_number,
      'slug', c.slug,
      'organization_number', c.organization_number,
      'country', c.country,
      'is_platform', coalesce(co.is_platform, false)
    ) order by c.customer_number), '[]'::jsonb)
    from public.customers c
    join public.companies co on co.id = c.company_id
    where c.organization_number is not null
      and btrim(c.organization_number) <> ''
    limit 20
  ),
  'slug_aipify_demo_taken', exists(
    select 1 from public.organizations where lower(slug) = 'aipify-demo'
  ) or exists(
    select 1 from public.customers where lower(slug) = 'aipify-demo'
  ) or exists(
    select 1 from public.companies where lower(slug) = 'aipify-demo'
  )
) as payload;
