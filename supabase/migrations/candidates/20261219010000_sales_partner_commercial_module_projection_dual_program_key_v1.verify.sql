-- Read-only verify for dual program-key module projection.
select jsonb_build_object(
  'helper_accepts_both_keys', position(
    'p.program_key in (''tenant_commercial'', ''tenant_sales_partner_program'')' in
    pg_get_functiondef('public.ensure_sales_partner_commercial_module_projection(uuid)'::regprocedure)
  ) > 0,
  'helper_accepts_paid_key', position(
    'tenant_sales_partner_program' in
    pg_get_functiondef('public.ensure_sales_partner_commercial_module_projection(uuid)'::regprocedure)
  ) > 0,
  'helper_requires_only_paid_key', position(
    'p.program_key = ''tenant_sales_partner_program''' in
    pg_get_functiondef('public.ensure_sales_partner_commercial_module_projection(uuid)'::regprocedure)
  ) > 0,
  'activate_canonical', position(
    '_sp_canonical_auth_user_id' in
    pg_get_functiondef('public.activate_sales_partner_commercial_license_from_payment(uuid,text,text,text,uuid)'::regprocedure)
  ) > 0,
  'activate_calls_projection', position(
    'ensure_sales_partner_commercial_module_projection' in
    pg_get_functiondef('public.activate_sales_partner_commercial_license_from_payment(uuid,text,text,text,uuid)'::regprocedure)
  ) > 0,
  'activate_reuses_existing_program', position(
    'select * into v_program' in
    pg_get_functiondef('public.activate_sales_partner_commercial_license_from_payment(uuid,text,text,text,uuid)'::regprocedure)
  ) > 0,
  'programs', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id,
      'owner_tenant_id', p.owner_tenant_id,
      'program_key', p.program_key,
      'kind', p.kind,
      'active', p.active
    ) order by p.created_at), '[]'::jsonb)
    from public.sales_partner_programs p
    where p.kind = 'tenant_commercial'
  ),
  'module_rows', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'tenant_id', tm.tenant_id,
      'enabled', tm.enabled,
      'licensed', tm.licensed,
      'status', tm.status
    )), '[]'::jsonb)
    from public.tenant_modules tm
    where tm.module_key = 'sales_partner_commercial'
  )
) as verify;
