-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_STAGING_COMPANY_ADDRESS_E2E_FIXTURE_PARAMETERIZED_V2
-- Environment: Staging Core ONLY — auedugihkduoaikfusqe
-- Forbidden: Production
-- B3 EXCLUDED from consolidated approval batch — separate YES required.
--
-- PARAMETERIZATION CONTRACT (immutable file bytes)
--   This file MUST remain unbound. Do not embed a real customer UUID here.
--   Owner approves BOTH:
--     1) this file SHA256
--     2) exact bind value as a separate approved parameter (synthetic Staging
--        identity only — never Production copy)
--   Apply method: set local variable in a one-shot DO wrapper that the owner
--   pastes with the approved UUID, OR re-issue a bound disposable candidate
--   whose bytes+SHA are approved after binding.
--
-- TARGET IDENTITY SELECTION RULES (owner chooses; agent does not bind)
--   Must satisfy ALL:
--     - exists in public.customers
--     - exists in public.organizations with organizations.id = customers.id
--       (canonical portal create relationship when present; 7/9 Staging rows)
--     - no existing organization_registration_profiles for that customer_id
--     - synthetic use only; no Production private content
--   Prefer a customer with orphaned company_id (company_id set but no companies join)
--   so the fixture repairs the display-name SoR link.
--
-- EXPECTED CHANGES AFTER BOUND APPLY
--   1) Ensure public.companies row linked via customers.company_id
--      (create synthetic company if link missing/orphaned)
--   2) Insert exactly one organization_registration_profiles row with
--      workspace_metadata.staging_fixture = 'company_address_e2e_v2'
--   3) Does NOT call update_platform_portal_customer_company_address
--
-- RELATIONSHIP EVIDENCE (Staging 2026-11-30, read-only)
--   customers=9; organizations=7; customers⋈organizations on id=7;
--   customers without matching org=2 (must NOT be chosen unless org created first);
--   company_id set=2; company join ok=0 (orphaned links exist).
--   org.id=customer.id is CANONICAL for portal-created customers when present,
--   not universal for every Staging customer row.
--
-- EXECUTABLE BODY (unbound — raises until owner bind wrapper supplies id)
do $$
declare
  v_customer_id uuid := null; -- OWNER_APPROVED_BIND_ONLY — keep null in this immutable file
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
