-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token (Staging): YES_STAGING_PLATFORM_CUSTOMER_CREATE_REGISTRATION_PROFILE_V1_20261205
-- Token (Production): YES_PRODUCTION_PLATFORM_CUSTOMER_CREATE_REGISTRATION_PROFILE_V1_20261205
-- Environment: Staging auedugihkduoaikfusqe first; Production qbcqoixhrvhnuwphefvw requires SEPARATE exact YES
--
-- PURPOSE: Permanent registration-profile creation inside create_platform_portal_customer
-- after organization sync, using constraint-valid defaults (employee_range='1-5',
-- organization_type='company'). Empty address fields are filled by authorized
-- company-address write. Never invent addresses. Never Stripe. Never mutate invoices.
-- Also sets customers.id explicitly via gen_random_uuid() for environments without DEFAULT.
-- AUTOMATIC_ROLLBACK=NO · HISTORICAL_INVOICE_MUTATION=NO

create or replace function public.create_platform_portal_customer(p_organization_number text, p_legal_name text, p_display_name text, p_slug text, p_country text DEFAULT NULL::text, p_environment_type text DEFAULT 'production'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare
  v_org_number text;
  v_legal_name text;
  v_display_name text;
  v_slug text;
  v_country text;
  v_environment_type text;
  v_company_id uuid;
  v_customer_id uuid;
  v_customer_number text;
  v_placeholder_email text;
  v_created_at timestamptz;
  v_status text;
  v_existing_id uuid;
  v_timezone text;
  v_is_super_admin boolean;
  v_internal_authorized boolean;
begin
  perform public._ppsf258_require_platform_access();

  v_environment_type := lower(nullif(btrim(coalesce(p_environment_type, '')), ''));
  if v_environment_type is null then
    v_environment_type := 'production';
  end if;

  if v_environment_type not in ('production', 'internal') then
    raise exception 'INVALID_ENVIRONMENT_TYPE' using errcode = 'P0001';
  end if;

  if v_environment_type = 'internal' then
    v_is_super_admin := public._platform_portal_is_active_super_admin();
    v_internal_authorized := public._platform_portal_internal_customer_create_authorized();

    if not v_is_super_admin then
      raise exception 'INTERNAL_ENVIRONMENT_SUPER_ADMIN_REQUIRED' using errcode = 'P0001';
    end if;

    if not v_internal_authorized then
      raise exception 'INTERNAL_ENVIRONMENT_NOT_AUTHORIZED' using errcode = 'P0001';
    end if;
  end if;

  v_country := upper(nullif(btrim(coalesce(p_country, '')), ''));
  if v_country is null or length(v_country) <> 2 or v_country !~ '^[A-Z]{2}$' then
    raise exception 'INVALID_COUNTRY' using errcode = 'P0001';
  end if;

  if v_country = 'NO' then
    v_org_number := regexp_replace(coalesce(p_organization_number, ''), '\D', '', 'g');
    if length(v_org_number) <> 9 then
      raise exception 'INVALID_ORGANIZATION_NUMBER' using errcode = 'P0001';
    end if;
  else
    v_org_number := nullif(btrim(coalesce(p_organization_number, '')), '');
    if v_org_number is null
       or char_length(v_org_number) < 2
       or char_length(v_org_number) > 64 then
      raise exception 'INVALID_ORGANIZATION_NUMBER' using errcode = 'P0001';
    end if;
  end if;

  v_legal_name := nullif(btrim(coalesce(p_legal_name, '')), '');
  v_display_name := nullif(btrim(coalesce(p_display_name, '')), '');
  if v_legal_name is null then
    raise exception 'INVALID_LEGAL_NAME' using errcode = 'P0001';
  end if;
  if v_display_name is null then
    v_display_name := v_legal_name;
  end if;

  v_slug := lower(btrim(coalesce(p_slug, '')));
  v_slug := regexp_replace(v_slug, '[^a-z0-9]+', '-', 'g');
  v_slug := regexp_replace(v_slug, '-+', '-', 'g');
  v_slug := trim(both '-' from v_slug);
  if v_slug is null or v_slug = '' or length(v_slug) < 2 or length(v_slug) > 64 then
    raise exception 'INVALID_SLUG' using errcode = 'P0001';
  end if;

  if v_slug in (
    'platform', 'app', 'admin', 'super', 'api', 'login', 'auth',
    'my-company-1', 'aipify', 'aipify-group', 'aipify-internal'
  ) then
    raise exception 'RESERVED_SLUG' using errcode = 'P0001';
  end if;

  if v_slug = 'unonight' and exists (
    select 1
    from public.organizations o
    where lower(o.slug) = 'unonight'
  ) then
    raise exception 'RESERVED_SLUG' using errcode = 'P0001';
  end if;

  -- Country-aware duplicate protection on ordinary customers only.
  select cu.id
  into v_existing_id
  from public.customers cu
  join public.companies co on co.id = cu.company_id
  where upper(coalesce(nullif(btrim(cu.country), ''), '')) = v_country
    and (
      case
        when v_country = 'NO' then
          regexp_replace(coalesce(cu.organization_number, ''), '\D', '', 'g') = v_org_number
        else
          lower(btrim(coalesce(cu.organization_number, ''))) = lower(v_org_number)
      end
    )
    and coalesce(co.is_platform, false) = false
    and co.id <> '2697c432-d03d-44f6-839c-66200fd20b55'::uuid
    and cu.id <> '97a4bbcd-a223-47bd-9a3e-eadab02aaf1c'::uuid
    and co.id <> '9a2a6eab-e47d-4473-9fd5-baee226d4db7'::uuid
  limit 1;

  if v_existing_id is not null then
    raise exception 'DUPLICATE_ORGANIZATION_NUMBER' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.companies c where lower(c.slug) = v_slug
  ) or exists (
    select 1 from public.organizations o where lower(o.slug) = v_slug
  ) or exists (
    select 1 from public.customers cu where lower(coalesce(cu.slug, '')) = v_slug
  ) then
    raise exception 'DUPLICATE_SLUG' using errcode = 'P0001';
  end if;

  insert into public.companies (name, slug, is_platform)
  values (v_display_name, v_slug, false)
  returning id into v_company_id;

  if v_company_id in (
    '2697c432-d03d-44f6-839c-66200fd20b55'::uuid,
    '9a2a6eab-e47d-4473-9fd5-baee226d4db7'::uuid
  ) then
    raise exception 'EXCLUDED_IDENTITY' using errcode = 'P0001';
  end if;

  v_customer_number := public.format_customer_number(nextval('public.customer_number_seq'));
  -- Schema requires email NOT NULL; store a non-contact system placeholder only.
  -- Never return this value from Platform Portal APIs.
  v_placeholder_email := 'platform-provisioned+' || v_slug || '@noreply.aipify.internal';
  v_timezone := case when v_country = 'NO' then 'Europe/Oslo' else 'UTC' end;

  -- Explicit id: portable across environments where customers.id has no DEFAULT.
  insert into public.customers (
    id,
    customer_number,
    company_id,
    customer_type,
    company_name,
    organization_number,
    email,
    country,
    language,
    status,
    environment_type,
    slug,
    timezone
  ) values (
    gen_random_uuid(),
    v_customer_number,
    v_company_id,
    'company',
    v_legal_name,
    v_org_number,
    v_placeholder_email,
    v_country,
    'en',
    'active',
    v_environment_type,
    v_slug,
    v_timezone
  )
  returning id, status, created_at into v_customer_id, v_status, v_created_at;

  if v_customer_id = '97a4bbcd-a223-47bd-9a3e-eadab02aaf1c'::uuid then
    raise exception 'EXCLUDED_IDENTITY' using errcode = 'P0001';
  end if;

  perform public._mta_sync_organization_from_customer(v_customer_id);

  if not exists (
    select 1 from public.organizations o where o.id = v_customer_id
  ) then
    raise exception 'ORGANIZATION_SYNC_FAILED' using errcode = 'P0001';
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
    organization_type,
    primary_use_cases,
    growth_partner_eligible,
    enterprise_candidate,
    verification_status,
    product_updates_opt_in,
    registration_2fa_skipped,
    registration_2fa_enabled,
    workspace_metadata
  ) values (
    v_customer_id,
    v_customer_id,
    v_legal_name,
    v_placeholder_email,
    null,
    v_country,
    v_legal_name,
    v_org_number,
    '',
    '',
    '',
    v_country,
    null,
    'unspecified',
    '1-5',
    'company',
    '{}'::text[],
    false,
    false,
    'pending',
    false,
    true,
    false,
    jsonb_build_object(
      'created_by', 'create_platform_portal_customer',
      'created_reason', 'registration_profile_on_customer_onboarding',
      'ensure_defaults', jsonb_build_object(
        'employee_range', '1-5',
        'organization_type', 'company'
      )
    )
  );

  begin
    perform public.record_platform_admin_audit_event(
      'platform_customer_created',
      'organization',
      v_customer_id::text,
      jsonb_build_object(
        'company_id', v_company_id,
        'slug', v_slug,
        'organization_number', v_org_number,
        'country', v_country,
        'environment_type', v_environment_type,
        'actor_is_super_admin', public._platform_portal_is_active_super_admin(),
        'internal_create_authorized',
          case
            when v_environment_type = 'internal' then true
            else null
          end
      )
    );
  exception
    when others then
      -- Audit must not block identity creation after successful writes.
      null;
  end;

  return jsonb_build_object(
    'customer', jsonb_build_object(
      'id', v_customer_id,
      'company_id', v_company_id,
      'name', v_display_name,
      'legal_name', v_legal_name,
      'slug', v_slug,
      'organization_number', v_org_number,
      'status', v_status,
      'environment_type', v_environment_type,
      'created_at', v_created_at
    ),
    'created', jsonb_build_object(
      'company', true,
      'organization', true,
      'customer', true,
      'registration_profile', true,
      'payment_profile', false,
      'license', false,
      'domain', false,
      'installation', false
    )
  );
end;
$$;

revoke all on function public.create_platform_portal_customer(
  text, text, text, text, text, text
) from public, anon;

grant execute on function public.create_platform_portal_customer(
  text, text, text, text, text, text
) to authenticated, service_role;

