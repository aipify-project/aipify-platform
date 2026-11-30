-- BOUND_EXECUTABLE — B3 one-shot apply wrapper
-- Token: YES_STAGING_COMPANY_ADDRESS_E2E_FIXTURE_PARAMETERIZED_V2
-- Environment: Staging Core ONLY — auedugihkduoaikfusqe
-- Forbidden: Production
-- Immutable source: docs/sql-candidates/20261130_staging_company_address_e2e_fixture_parameterized_v2.sql
-- Immutable SHA256: e9566288f0c807b769ea0841a2f0c09f0c2bbde14001ab8bb7b89101b771e4c6
-- Approved bind UUID: 063c4962-5c3e-4137-88c4-cc304004a436
-- Diff vs immutable executable body: ONLY v_customer_id null → approved UUID
-- Do not commit as replacement for the immutable parameterized candidate.
do $$
declare
  v_customer_id uuid := '063c4962-5c3e-4137-88c4-cc304004a436'; -- OWNER_APPROVED_BIND
  v_company_id uuid;
  v_org_id uuid;
  v_prior_company_id uuid;
begin
  if v_customer_id is null then
    raise exception 'owner_bind_required: approve exact UUID parameter separately; do not edit this immutable file';
  end if;

  if not exists (select 1 from public.customers where id = v_customer_id) then
    raise exception 'customer_not_found';
  end if;

  select c.company_id
    into v_prior_company_id
  from public.customers c
  where c.id = v_customer_id
  for update;

  if v_prior_company_id is not null
     and exists (select 1 from public.companies co where co.id = v_prior_company_id) then
    v_company_id := v_prior_company_id;
  else
    insert into public.companies (name, slug, is_platform)
    values (
      'STAGING FIXTURE Display Co',
      'staging-fixture-' || substr(replace(v_customer_id::text, '-', ''), 1, 12),
      false
    )
    returning id into v_company_id;

    update public.customers
    set company_id = v_company_id, updated_at = now()
    where id = v_customer_id;
  end if;

  v_org_id := v_customer_id;
  if not exists (select 1 from public.organizations o where o.id = v_org_id) then
    raise exception 'organization_missing_for_customer: choose identity with organizations.id=customers.id';
  end if;

  if exists (
    select 1 from public.organization_registration_profiles where customer_id = v_customer_id
  ) then
    raise exception 'registration_profile_already_exists';
  end if;

  insert into public.organization_registration_profiles (
    customer_id,
    organization_id,
    owner_full_name,
    business_email,
    owner_phone,
    owner_country,
    company_name,
    organization_number,
    business_address,
    postal_code,
    city,
    organization_country,
    website,
    industry,
    employee_range,
    primary_use_cases,
    organization_type,
    verification_status,
    workspace_metadata,
    registration_completed_at
  ) values (
    v_customer_id,
    v_org_id,
    'STAGING FIXTURE Owner',
    'staging-fixture@customer.example',
    '+4700000001',
    'NO',
    'STAGING FIXTURE Legal AS',
    null,
    'Fixture Street 1',
    '0150',
    'Oslo',
    'NO',
    'https://customer.example',
    'software',
    '1-5',
    array['support']::text[],
    'company',
    'pending',
    jsonb_build_object(
      'staging_fixture', 'company_address_e2e_v2',
      'prior_company_id', v_prior_company_id,
      'company_id', v_company_id
    ),
    now()
  );
end;
$$;
