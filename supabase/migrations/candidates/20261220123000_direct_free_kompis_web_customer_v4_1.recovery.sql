-- Recovery for direct free Kompis Web customer writer V4.1.
-- PREPARED ONLY — apply only with exact owner YES.
-- Restores the V3 ensure and status function bodies that were applied on Staging
-- before Free V4.
-- Does not delete customer, license, membership, or plan-event rows.
-- Drops V4 eligibility helpers. Leaves public._core_customer_relation_denied in place
-- because Growth V3 uses it.

create or replace function public.ensure_direct_free_aipify_customer()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_auth_id uuid;
  v_email text;
  v_confirmed timestamptz;
  v_full_name text;
  v_intent text;
  v_company_meta text;
  v_display_name text;
  v_customer_type text;
  v_user public.users%rowtype;
  v_company_id uuid;
  v_customer public.customers%rowtype;
  v_module public.tenant_modules%rowtype;
  v_slug text;
  v_base_slug text;
  v_seq bigint;
  v_created boolean := false;
  v_paid_plan text;
  v_sub_status text;
  v_skip_reason text;
begin
  v_auth_id := auth.uid();
  if v_auth_id is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_auth_id::text, 0));

  select
    lower(trim(u.email)),
    u.email_confirmed_at,
    coalesce(nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''), split_part(u.email, '@', 1)),
    lower(coalesce(u.raw_user_meta_data ->> 'product_intent', '')),
    nullif(btrim(u.raw_user_meta_data ->> 'company_name'), '')
  into v_email, v_confirmed, v_full_name, v_intent, v_company_meta
  from auth.users u
  where u.id = v_auth_id;

  if v_email is null or v_email = '' or v_confirmed is null then
    return jsonb_build_object('ok', false, 'reason', 'email_unconfirmed');
  end if;

  select * into v_user
  from public.users
  where auth_user_id = v_auth_id
  limit 1;

  if v_user.id is not null
     and to_regprocedure('public._irp_user_account_ok(uuid)') is not null
     and not public._irp_user_account_ok(v_user.id) then
    return jsonb_build_object('ok', false, 'created', false, 'reason', 'account_not_authorized');
  end if;

  if v_intent in ('growth_partner', 'seller', 'sales_partner') then
    v_skip_reason := 'seller_only_intent';
  end if;

  if v_skip_reason is null and to_regclass('public.growth_partner_app_profiles') is not null then
    if exists (
      select 1 from public.growth_partner_app_profiles p
      where p.auth_user_id = v_auth_id
         or lower(coalesce(p.email, '')) = v_email
    ) then
      v_skip_reason := 'seller_only_profile';
    end if;
  end if;

  if v_skip_reason is null and to_regclass('public.sales_partner_seller_applications') is not null then
    if exists (
      select 1 from public.sales_partner_seller_applications a
      where a.applicant_auth_user_id = v_auth_id
         or lower(coalesce(a.applicant_email, '')) = v_email
    ) then
      v_skip_reason := 'merchant_seller_application';
    end if;
  end if;

  if v_skip_reason is null and to_regclass('public.sales_partner_seller_invitations') is not null then
    if exists (
      select 1 from public.sales_partner_seller_invitations i
      where lower(coalesce(i.invitee_email, '')) = v_email
        and lower(coalesce(i.status, '')) in ('pending', 'sent', 'invited')
    ) then
      v_skip_reason := 'pending_seller_invitation';
    end if;
  end if;

  if v_skip_reason is null and to_regclass('public.organization_employee_invitations') is not null then
    if exists (
      select 1 from public.organization_employee_invitations i
      where lower(coalesce(i.email, '')) = v_email
        and lower(coalesce(i.status, '')) in ('pending', 'sent', 'invited')
    ) then
      v_skip_reason := 'pending_employee_invitation';
    end if;
  end if;

  if v_skip_reason is null and to_regclass('public.team_invitations') is not null then
    if exists (
      select 1 from public.team_invitations i
      where lower(coalesce(i.email, '')) = v_email
        and lower(coalesce(i.status, '')) in ('pending', 'sent', 'invited')
    ) then
      v_skip_reason := 'pending_team_invitation';
    end if;
  end if;

  if v_user.id is not null then
    if exists (
      select 1
      from public.organization_users ou
      join public.customers c on c.id = ou.organization_id
      where ou.user_id = v_user.id
        and ou.status = 'active'
        and lower(coalesce(c.email, '')) <> v_email
    ) then
      v_skip_reason := coalesce(v_skip_reason, 'existing_foreign_membership');
    end if;
  end if;

  select * into v_customer
  from public.customers c
  where lower(c.email) = v_email
  limit 1;

  if v_customer.id is null and v_user.company_id is not null then
    select * into v_customer
    from public.customers c
    where c.company_id = v_user.company_id
    limit 1;
    if v_customer.id is not null and lower(coalesce(v_customer.email, '')) <> v_email then
      v_customer := null;
    end if;
  end if;

  -- Seller-only, merchant, and invited identities keep their real role.
  -- They may later create a direct free customer voluntarily; this writer does not invent one.
  if v_skip_reason is not null and v_customer.id is null then
    return jsonb_build_object('ok', true, 'skipped', true, 'reason', v_skip_reason);
  end if;

  if v_customer.id is not null
     and public._core_customer_relation_denied(v_customer.status) then
    return jsonb_build_object(
      'ok', false,
      'created', false,
      'reason', 'customer_not_active',
      'customer_id', v_customer.id
    );
  end if;

  if v_customer.id is not null then
    select lower(coalesce(s.plan_key, s.plan_type, '')), lower(coalesce(s.status, ''))
      into v_paid_plan, v_sub_status
    from public.subscriptions s
    where s.customer_id = v_customer.id
    limit 1;

    select * into v_module
    from public.tenant_modules tm
    where tm.tenant_id = v_customer.id
      and tm.module_key = 'website_kompis'
    limit 1;

    -- Existing licensed accounts keep entitlement, quota, and administrative status.
    if v_module.id is not null then
      return jsonb_build_object(
        'ok', true,
        'created', false,
        'customer_id', v_customer.id,
        'organization_id', v_customer.id,
        'company_id', v_customer.company_id,
        'license_id', v_module.id,
        'plan', v_module.website_kompis_plan,
        'plan_state', v_module.website_kompis_plan_state,
        'preserved_existing', true,
        'preserved_paid', lower(coalesce(v_module.website_kompis_plan, '')) in ('standard', 'pro')
          or v_paid_plan = 'lifetime',
        'preserved_suspended', lower(coalesce(v_module.website_kompis_plan_state, '')) in ('suspended', 'cancelled')
          or lower(coalesce(v_module.status, '')) = 'disabled'
          or coalesce(v_module.enabled, false) = false
          or coalesce(v_module.licensed, false) = false
      );
    end if;

    -- Commercial entitlements already exist. Do not invent a Free license over them.
    if v_paid_plan is not null or v_sub_status is not null then
      return jsonb_build_object(
        'ok', true,
        'created', false,
        'customer_id', v_customer.id,
        'organization_id', v_customer.id,
        'company_id', v_customer.company_id,
        'preserved_paid', true,
        'preserved_existing', true
      );
    end if;

    if v_skip_reason is not null then
      return jsonb_build_object(
        'ok', true,
        'skipped', true,
        'reason', v_skip_reason,
        'customer_id', v_customer.id,
        'organization_id', v_customer.id
      );
    end if;

    if v_user.id is null and v_customer.company_id is not null then
      insert into public.users (auth_user_id, company_id, full_name, role)
      values (v_auth_id, v_customer.company_id, v_full_name, 'owner')
      returning * into v_user;
    end if;
  else
    v_display_name := coalesce(v_company_meta, v_full_name);
    v_customer_type := case when v_company_meta is not null then 'company' else 'private' end;

    if v_user.id is not null and v_user.company_id is not null
       and not exists (select 1 from public.customers c where c.company_id = v_user.company_id) then
      v_company_id := v_user.company_id;
      update public.companies
         set name = v_display_name
       where id = v_company_id
         and name = 'My Company';
    else
      v_base_slug := public.slugify_company_name(v_display_name);
      if v_base_slug is null or btrim(v_base_slug) = '' then
        v_base_slug := 'account';
      end if;
      v_slug := v_base_slug;
      while exists (select 1 from public.companies where slug = v_slug) loop
        v_slug := v_base_slug || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
      end loop;

      insert into public.companies (name, slug, is_platform)
      values (v_display_name, v_slug, false)
      returning id into v_company_id;

      if v_user.id is null then
        insert into public.users (auth_user_id, company_id, full_name, role)
        values (v_auth_id, v_company_id, v_full_name, 'owner')
        returning * into v_user;
      else
        update public.users
           set company_id = v_company_id,
               full_name = coalesce(nullif(btrim(full_name), ''), v_full_name),
               role = 'owner'
         where id = v_user.id
         returning * into v_user;
      end if;
    end if;

    if v_user.id is null then
      insert into public.users (auth_user_id, company_id, full_name, role)
      values (v_auth_id, v_company_id, v_full_name, 'owner')
      returning * into v_user;
    end if;

    begin
      v_seq := nextval('public.customer_number_seq');
      insert into public.customers (
        customer_number, company_id, customer_type, company_name, organization_number,
        full_name, email, status
      ) values (
        public.format_customer_number(v_seq),
        v_company_id,
        v_customer_type,
        v_display_name,
        null,
        v_full_name,
        v_email,
        'active'
      )
      returning * into v_customer;
      v_created := true;
    exception
      when unique_violation then
        select * into v_customer
        from public.customers c
        where lower(c.email) = v_email
        limit 1;
        if v_customer.id is null then
          raise;
        end if;
        v_created := false;
        if public._core_customer_relation_denied(v_customer.status) then
          return jsonb_build_object(
            'ok', false,
            'created', false,
            'reason', 'customer_not_active',
            'customer_id', v_customer.id
          );
        end if;
        select * into v_module
        from public.tenant_modules tm
        where tm.tenant_id = v_customer.id
          and tm.module_key = 'website_kompis'
        limit 1;
        if v_module.id is not null then
          return jsonb_build_object(
            'ok', true,
            'created', false,
            'customer_id', v_customer.id,
            'organization_id', v_customer.id,
            'company_id', v_customer.company_id,
            'license_id', v_module.id,
            'plan', v_module.website_kompis_plan,
            'plan_state', v_module.website_kompis_plan_state,
            'preserved_existing', true
          );
        end if;
    end;
  end if;

  insert into public.tenant_modules (
    tenant_id, module_key, enabled, licensed, status, mode, settings, enabled_at,
    website_kompis_plan, website_kompis_plan_state, website_kompis_plan_version, metadata
  ) values (
    v_customer.id,
    'website_kompis',
    true,
    true,
    'enabled',
    'safe',
    jsonb_build_object('answer_quota', 150, 'quota_kind', 'lifetime_total'),
    now(),
    'free',
    'active',
    1,
    jsonb_build_object('source', 'direct_free_registration', 'domain_required', false)
  )
  on conflict (tenant_id, module_key) do nothing;

  select * into v_module
  from public.tenant_modules tm
  where tm.tenant_id = v_customer.id
    and tm.module_key = 'website_kompis'
  limit 1;

  perform public._mta_sync_organization_from_customer(v_customer.id);
  perform public._mta_seed_organization_modules(v_customer.id);
  perform public._mta_seed_organization_settings(v_customer.id);
  perform public._mta_backfill_memberships(v_customer.id);

  if to_regclass('public.organization_user_context') is not null then
    insert into public.organization_user_context (user_id, organization_id)
    values (v_user.id, v_customer.id)
    on conflict (user_id) do update set
      organization_id = excluded.organization_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'created', v_created,
    'customer_id', v_customer.id,
    'organization_id', v_customer.id,
    'company_id', v_customer.company_id,
    'license_id', v_module.id,
    'plan', v_module.website_kompis_plan,
    'plan_state', v_module.website_kompis_plan_state,
    'domain_count', case
      when to_regclass('public.customer_domains') is null then 0
      else (
        select count(*)::integer
        from public.customer_domains cd
        where cd.customer_id = v_customer.id
          and lower(coalesce(cd.status, '')) <> 'removed'
      )
    end,
    'preserved_paid', false
  );
end;
$$;

revoke all on function public.ensure_direct_free_aipify_customer() from public, anon;
grant execute on function public.ensure_direct_free_aipify_customer() to authenticated;

create or replace function public.get_direct_free_kompis_web_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_email text;
  v_customer public.customers%rowtype;
  v_module public.tenant_modules%rowtype;
  v_user_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select lower(trim(email)) into v_email from auth.users where id = auth.uid();

  select * into v_customer
  from public.customers
  where lower(email) = v_email
  limit 1;

  if v_customer.id is null then
    select u.id into v_user_id from public.users u where u.auth_user_id = auth.uid() limit 1;
    if v_user_id is not null then
      select c.* into v_customer
      from public.customers c
      join public.users u on u.company_id = c.company_id
      where u.id = v_user_id
      limit 1;
    end if;
  end if;

  if v_customer.id is null then
    return jsonb_build_object('ok', true, 'found', false);
  end if;

  select * into v_module
  from public.tenant_modules
  where tenant_id = v_customer.id
    and module_key = 'website_kompis'
  limit 1;

  return jsonb_build_object(
    'ok', true,
    'found', true,
    'customer_id', v_customer.id,
    'customer_status', v_customer.status,
    'customer_denied', public._core_customer_relation_denied(v_customer.status),
    'organization_id', v_customer.id,
    'license_id', v_module.id,
    'plan', v_module.website_kompis_plan,
    'plan_state', v_module.website_kompis_plan_state,
    'licensed', coalesce(v_module.licensed, false),
    'domain_count', case
      when to_regclass('public.customer_domains') is null then 0
      else (
        select count(*)::integer
        from public.customer_domains cd
        where cd.customer_id = v_customer.id
          and lower(coalesce(cd.status, '')) <> 'removed'
      )
    end
  );
end;
$$;

revoke all on function public.get_direct_free_kompis_web_status() from public, anon;
grant execute on function public.get_direct_free_kompis_web_status() to authenticated;

drop function if exists public._direct_free_uninitialized_module_eligible(uuid, public.tenant_modules);
drop function if exists public._direct_free_commercial_entitlement_present(uuid);
