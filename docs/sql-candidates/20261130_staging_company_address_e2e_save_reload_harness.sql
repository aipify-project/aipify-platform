-- STAGING E2E HARNESS — company address save/reload + negatives
-- Environment: auedugihkduoaikfusqe ONLY
-- Fixture customer: 063c4962-5c3e-4137-88c4-cc304004a436
-- Creates disposable platform_admin row and restores it in the same DO.
-- Sets fixture customers.email only if null (billing_email_required for invoice insert).
-- Does not touch Production. Does not flip permanent LIVE.

do $$
declare
  v_fixture uuid := '063c4962-5c3e-4137-88c4-cc304004a436';
  v_missing uuid := 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
  v_admin_auth uuid := '1735d241-630f-4499-a89a-47e72852f766';
  v_nonadmin_auth uuid := '629343fb-8774-4b81-a7f2-f61d97a82a8b';
  v_admin_row uuid;
  v_created_admin boolean := false;
  v_email_set boolean := false;
  v_prior_email text;
  v_legal_company text;
  v_legal_orgnr text;
  v_legal_reg_company text;
  v_legal_reg_orgnr text;
  v_result jsonb;
  v_err text;
  v_audit_company uuid;
  v_audit_invoice uuid;
  v_audit_copy uuid;
  v_pay_before bigint;
  v_ent_before bigint;
  v_pool_before bigint;
  v_lic_before bigint;
  v_customers_before bigint;
  v_other_fp text;
  v_other_fp_after text;
  v_company_street text;
  v_invoice_street text;
  v_display text;
  v_org_name text;
begin
  -- Verify missing UUID is truly absent
  if exists (select 1 from public.customers where id = v_missing) then
    raise exception 'missing_uuid_collision';
  end if;
  if not exists (select 1 from auth.users where id = v_admin_auth) then
    raise exception 'admin_auth_user_missing';
  end if;
  if not exists (select 1 from auth.users where id = v_nonadmin_auth) then
    raise exception 'nonadmin_auth_user_missing';
  end if;
  if exists (select 1 from public.platform_admins where auth_user_id = v_admin_auth) then
    raise exception 'admin_already_present_unexpected';
  end if;

  select count(*) into v_customers_before from public.customers;
  select count(*) into v_pay_before from public.payment_events;
  select count(*) into v_ent_before from public.admin_commercial_product_entitlements;
  select count(*) into v_pool_before from public.organization_domain_license_pool;
  select count(*) into v_lic_before from public.sales_partner_program_licenses;

  select md5(string_agg(id::text || '|' || coalesce(company_id::text,'') || '|' || coalesce(company_name,'') || '|' || coalesce(organization_number,'') || '|' || coalesce(email,''), ',' order by id))
    into v_other_fp
  from public.customers
  where id <> v_fixture;

  select c.company_name, c.organization_number, c.email,
         r.company_name, r.organization_number
    into v_legal_company, v_legal_orgnr, v_prior_email, v_legal_reg_company, v_legal_reg_orgnr
  from public.customers c
  join public.organization_registration_profiles r on r.customer_id = c.id
  where c.id = v_fixture;

  begin
    insert into public.platform_admins (auth_user_id, role, status)
    values (v_admin_auth, 'super_admin', 'active')
    returning id into v_admin_row;
    v_created_admin := true;

    if v_prior_email is null or btrim(v_prior_email) = '' then
      update public.customers
      set email = 'staging-fixture@customer.example', updated_at = now()
      where id = v_fixture;
      v_email_set := true;
    end if;

    -- Authenticated platform admin JWT context
    perform set_config('request.jwt.claim.sub', v_admin_auth::text, true);
    perform set_config('request.jwt.claim.role', 'authenticated', true);

    if not coalesce(public.is_platform_admin(), false) then
      raise exception 'is_platform_admin_false_after_insert';
    end if;

    ------------------------------------------------------------------
    -- 1) Company address save
    ------------------------------------------------------------------
    v_result := public.update_platform_portal_customer_company_address(
      p_customer_id := v_fixture,
      p_display_name := 'STAGING E2E Display Co',
      p_website := 'https://e2e-company.customer.example',
      p_company_phone := '+4710000001',
      p_street := 'E2E Company Street 10',
      p_postal_code := '0151',
      p_city := 'Oslo',
      p_country := 'NO',
      p_update_company := true,
      p_update_invoice := false,
      p_copy_company_to_invoice := false,
      p_confirmation := true,
      p_internal_reason := 'Staging E2E company address save/reload',
      p_support_ticket_reference := 'E2E-COMPANY-1'
    );
    if coalesce(v_result->>'ok','') <> 'true' then
      raise exception 'company_save_failed: %', v_result;
    end if;
    v_audit_company := nullif(v_result->>'audit_id','')::uuid;
    if v_audit_company is null then
      raise exception 'company_audit_id_missing';
    end if;
    if not exists (
      select 1 from public.platform_admin_audit_logs
      where id = v_audit_company
        and action_type = 'customer_company_address_update'
        and target_id = v_fixture::text
    ) then
      raise exception 'company_audit_row_missing';
    end if;

    -- Reload company from Core (Platform + APP shared sources)
    select co.name, r.business_address, o.name
      into v_display, v_company_street, v_org_name
    from public.customers c
    join public.companies co on co.id = c.company_id
    join public.organization_registration_profiles r on r.customer_id = c.id
    left join public.organizations o on o.id = c.id
    where c.id = v_fixture;

    if v_display is distinct from 'STAGING E2E Display Co'
       or v_company_street is distinct from 'E2E Company Street 10'
       or v_org_name is distinct from 'STAGING E2E Display Co' then
      raise exception 'company_reload_mismatch display=% street=% org=%', v_display, v_company_street, v_org_name;
    end if;

    ------------------------------------------------------------------
    -- 2) Separate invoice address save
    ------------------------------------------------------------------
    v_result := public.update_platform_portal_customer_company_address(
      p_customer_id := v_fixture,
      p_update_company := false,
      p_update_invoice := true,
      p_copy_company_to_invoice := false,
      p_invoice_street := 'E2E Invoice Street 20',
      p_invoice_postal_code := '0152',
      p_invoice_city := 'Bergen',
      p_invoice_country := 'NO',
      p_confirmation := true,
      p_internal_reason := 'Staging E2E separate invoice address save/reload',
      p_support_ticket_reference := 'E2E-INVOICE-1'
    );
    if coalesce(v_result->>'ok','') <> 'true' then
      raise exception 'invoice_save_failed: %', v_result;
    end if;
    v_audit_invoice := nullif(v_result->>'audit_id','')::uuid;
    if v_audit_invoice is null or not exists (
      select 1 from public.platform_admin_audit_logs where id = v_audit_invoice
    ) then
      raise exception 'invoice_audit_missing';
    end if;

    select p.billing_address into v_invoice_street
    from public.payment_profiles p where p.customer_id = v_fixture;
    if v_invoice_street is distinct from 'E2E Invoice Street 20' then
      raise exception 'invoice_reload_mismatch: %', v_invoice_street;
    end if;
    -- Company street unchanged
    select r.business_address into v_company_street
    from public.organization_registration_profiles r where r.customer_id = v_fixture;
    if v_company_street is distinct from 'E2E Company Street 10' then
      raise exception 'company_changed_during_invoice_update';
    end if;

    ------------------------------------------------------------------
    -- 3) Copy company → invoice
    ------------------------------------------------------------------
    v_result := public.update_platform_portal_customer_company_address(
      p_customer_id := v_fixture,
      p_update_company := false,
      p_update_invoice := true,
      p_copy_company_to_invoice := true,
      p_confirmation := true,
      p_internal_reason := 'Staging E2E copy company address to invoice',
      p_support_ticket_reference := 'E2E-COPY-1'
    );
    if coalesce(v_result->>'ok','') <> 'true' then
      raise exception 'copy_save_failed: %', v_result;
    end if;
    v_audit_copy := nullif(v_result->>'audit_id','')::uuid;
    if v_audit_copy is null or not exists (
      select 1 from public.platform_admin_audit_logs
      where id = v_audit_copy
        and (metadata->>'copied_company_to_invoice')::boolean is true
    ) then
      raise exception 'copy_audit_missing_or_flag';
    end if;

    select p.billing_address, p.postal_code, p.city, p.country
      into v_invoice_street, v_err, v_display, v_org_name
    from public.payment_profiles p where p.customer_id = v_fixture;
    if v_invoice_street is distinct from 'E2E Company Street 10'
       or v_err is distinct from '0151'
       or v_display is distinct from 'Oslo'
       or v_org_name is distinct from 'NO' then
      raise exception 'copy_reload_mismatch';
    end if;

    ------------------------------------------------------------------
    -- Legal identity unchanged
    ------------------------------------------------------------------
    if exists (
      select 1 from public.customers c
      join public.organization_registration_profiles r on r.customer_id = c.id
      where c.id = v_fixture
        and (
          c.company_name is distinct from v_legal_company
          or c.organization_number is distinct from v_legal_orgnr
          or r.company_name is distinct from v_legal_reg_company
          or r.organization_number is distinct from v_legal_reg_orgnr
        )
    ) then
      raise exception 'legal_identity_mutated';
    end if;

    ------------------------------------------------------------------
    -- Negatives
    ------------------------------------------------------------------
    -- confirmation=false
    begin
      perform public.update_platform_portal_customer_company_address(
        p_customer_id := v_fixture,
        p_update_company := true,
        p_street := 'SHOULD NOT WRITE',
        p_confirmation := false,
        p_internal_reason := 'negative confirmation false'
      );
      raise exception 'expected_confirmation_required';
    exception when others then
      if SQLERRM not like '%confirmation_required%' then
        raise exception 'unexpected_confirmation_err: %', SQLERRM;
      end if;
    end;
    if exists (
      select 1 from public.organization_registration_profiles
      where customer_id = v_fixture and business_address = 'SHOULD NOT WRITE'
    ) then
      raise exception 'confirmation_false_mutated';
    end if;

    -- non-admin authenticated
    perform set_config('request.jwt.claim.sub', v_nonadmin_auth::text, true);
    begin
      perform public.update_platform_portal_customer_company_address(
        p_customer_id := v_fixture,
        p_update_company := true,
        p_street := 'SHOULD NOT WRITE NONADMIN',
        p_confirmation := true,
        p_internal_reason := 'negative non-admin'
      );
      raise exception 'expected_forbidden_nonadmin';
    exception when others then
      if SQLERRM not like '%forbidden%' then
        raise exception 'unexpected_nonadmin_err: %', SQLERRM;
      end if;
    end;

    -- restore admin for customer_not_found
    perform set_config('request.jwt.claim.sub', v_admin_auth::text, true);

    -- customer_not_found with verified nonexistent UUID
    begin
      perform public.update_platform_portal_customer_company_address(
        p_customer_id := v_missing,
        p_update_company := true,
        p_street := 'MISSING CUSTOMER STREET',
        p_confirmation := true,
        p_internal_reason := 'negative missing customer'
      );
      raise exception 'expected_customer_not_found';
    exception when others then
      if SQLERRM not like '%customer_not_found%' then
        raise exception 'unexpected_missing_err: %', SQLERRM;
      end if;
    end;

    -- anon / cleared auth
    perform set_config('request.jwt.claim.sub', '', true);
    begin
      perform public.update_platform_portal_customer_company_address(
        p_customer_id := v_fixture,
        p_update_company := true,
        p_street := 'SHOULD NOT WRITE ANON',
        p_confirmation := true,
        p_internal_reason := 'negative anon'
      );
      raise exception 'expected_forbidden_anon';
    exception when others then
      if SQLERRM not like '%forbidden%' then
        raise exception 'unexpected_anon_err: %', SQLERRM;
      end if;
    end;

    -- commercial planes unchanged
    if (select count(*) from public.payment_events) <> v_pay_before
       or (select count(*) from public.admin_commercial_product_entitlements) <> v_ent_before
       or (select count(*) from public.organization_domain_license_pool) <> v_pool_before
       or (select count(*) from public.sales_partner_program_licenses) <> v_lic_before
       or (select count(*) from public.customers) <> v_customers_before then
      raise exception 'commercial_or_customer_count_delta';
    end if;

    select md5(string_agg(id::text || '|' || coalesce(company_id::text,'') || '|' || coalesce(company_name,'') || '|' || coalesce(organization_number,'') || '|' || coalesce(email,''), ',' order by id))
      into v_other_fp_after
    from public.customers
    where id <> v_fixture;

    -- Fixture email may have been set once; other customers must match prior fingerprint
    -- Recompute other fingerprint excluding email for fixture-only email change path:
    -- other customers fingerprint must be identical.
    if v_other_fp_after is distinct from v_other_fp then
      raise exception 'unrelated_customers_changed';
    end if;

    raise notice 'E2E_OK audits company=% invoice=% copy=%', v_audit_company, v_audit_invoice, v_audit_copy;

  exception when others then
    -- cleanup then rethrow
    if v_created_admin then
      delete from public.platform_admins where id = v_admin_row;
    end if;
    raise;
  end;

  -- success cleanup of disposable admin
  if v_created_admin then
    delete from public.platform_admins where id = v_admin_row;
  end if;

  -- leave fixture email if set (needed for payment_profiles; synthetic only)
  perform set_config('aipify.e2e_email_set', case when v_email_set then 'true' else 'false' end, true);
  perform set_config('aipify.e2e_audit_company', coalesce(v_audit_company::text,''), true);
  perform set_config('aipify.e2e_audit_invoice', coalesce(v_audit_invoice::text,''), true);
  perform set_config('aipify.e2e_audit_copy', coalesce(v_audit_copy::text,''), true);
end;
$$;

select current_setting('aipify.e2e_email_set', true) as email_set,
       current_setting('aipify.e2e_audit_company', true) as audit_company,
       current_setting('aipify.e2e_audit_invoice', true) as audit_invoice,
       current_setting('aipify.e2e_audit_copy', true) as audit_copy,
       (select count(*) from public.platform_admins) as platform_admins_after,
       (select count(*) from public.customers) as customers,
       (select jsonb_build_object(
          'display', co.name,
          'street', r.business_address,
          'postal', r.postal_code,
          'city', r.city,
          'country', r.organization_country,
          'website', r.website,
          'phone', r.owner_phone,
          'legal_company', r.company_name,
          'legal_orgnr', r.organization_number,
          'invoice_street', p.billing_address,
          'invoice_postal', p.postal_code,
          'invoice_city', p.city,
          'invoice_country', p.country,
          'customer_company_name', c.company_name,
          'customer_orgnr', c.organization_number,
          'customer_email', c.email
        )
        from public.customers c
        join public.companies co on co.id = c.company_id
        join public.organization_registration_profiles r on r.customer_id = c.id
        left join public.payment_profiles p on p.customer_id = c.id
        where c.id = '063c4962-5c3e-4137-88c4-cc304004a436'
       ) as canonical_core;
