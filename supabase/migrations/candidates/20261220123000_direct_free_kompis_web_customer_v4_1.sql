-- Direct free Aipify customer + Kompis Web Free license V4.1.
-- PREPARED ONLY — do not apply without a new exact owner YES.
-- Corrects V4 Staging finding: optional commercial evidence tables must be
-- queried only when present. Staging replay failed because public.invoices is absent.
-- Also keeps the V4 uninitialized-module Free initialization rules.
-- A NULL plan alone is not proof of Free eligibility.
-- Paid, trial, Lifetime, disabled, suspended, revoked, and other protected
-- entitlements stay unchanged. Existing quota is never reset.
-- Customer eligibility reuses Agent 2 lifecycle deny statuses.
-- Account authorization reuses public._irp_user_account_ok.
-- Staging first, then a separate Production YES.
-- No domain, installation, invoice, Stripe customer, paid subscription, or fake company name.
-- Does not create rows on apply. Runtime writes happen only for a verified signed-in identity.

do $$
begin
  if to_regclass('public.customers') is null
     or to_regclass('public.companies') is null
     or to_regclass('public.users') is null
     or to_regclass('public.organizations') is null
     or to_regclass('public.organization_users') is null
     or to_regclass('public.tenant_modules') is null
     or to_regclass('public.subscriptions') is null
     or to_regprocedure('public._mta_sync_organization_from_customer(uuid)') is null
     or to_regprocedure('public._mta_seed_organization_modules(uuid)') is null
     or to_regprocedure('public._mta_seed_organization_settings(uuid)') is null
     or to_regprocedure('public._mta_backfill_memberships(uuid)') is null
     or to_regprocedure('public.slugify_company_name(text)') is null
     or to_regprocedure('public.format_customer_number(bigint)') is null
     or to_regclass('public.customer_number_seq') is null
     or to_regprocedure('public.resolve_license_service_status(uuid)') is null then
    raise exception 'direct_free_kompis_web_dependency_missing';
  end if;
end $$;

alter table public.tenant_modules
  add column if not exists mode text default 'safe',
  add column if not exists settings jsonb default '{}'::jsonb,
  add column if not exists enabled_at timestamptz,
  add column if not exists website_kompis_plan text,
  add column if not exists website_kompis_plan_state text,
  add column if not exists website_kompis_plan_version integer,
  add column if not exists website_kompis_pending_plan text,
  add column if not exists website_kompis_pending_effective_at timestamptz,
  add column if not exists website_kompis_renewal_intent text,
  add column if not exists website_kompis_paid_through_at timestamptz,
  add column if not exists website_kompis_billing_interval text;

do $$
begin
  if not exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and tablename = 'customers'
      and indexname = 'customers_email_lower_uidx'
  ) then
    if exists (
      select 1
      from public.customers
      where email is not null and btrim(email) <> ''
      group by lower(email)
      having count(*) > 1
    ) then
      raise exception 'direct_free_kompis_web_duplicate_customer_email';
    end if;
    execute $idx$
      create unique index customers_email_lower_uidx
        on public.customers using btree (lower(email))
        where ((email is not null) and (btrim(email) <> ''::text))
    $idx$;
  end if;
end $$;

do $$
begin
  if to_regprocedure('public.handle_new_auth_user()') is not null then
    execute $fn$
      create or replace function public.handle_new_auth_user()
      returns trigger
      language plpgsql
      security definer
      set search_path = public
      as $body$
      declare
        v_company_id uuid;
        v_company_name text;
        v_company_slug text;
        v_full_name text;
      begin
        v_full_name := coalesce(new.raw_user_meta_data ->> 'full_name', '');
        v_company_name := coalesce(new.raw_user_meta_data ->> 'company_name', '');
        v_company_slug := coalesce(new.raw_user_meta_data ->> 'company_slug', '');

        if v_full_name = '' then
          v_full_name := split_part(new.email, '@', 1);
        end if;

        -- Direct free signup has no legal company yet. Do not invent "My Company".
        if btrim(v_company_slug) = '' and btrim(v_company_name) = '' then
          return new;
        end if;

        if to_regprocedure('public.resolve_tenant_company(text,text)') is null then
          return new;
        end if;

        v_company_id := public.resolve_tenant_company(v_company_slug, v_company_name);

        insert into public.users (auth_user_id, company_id, full_name, role)
        values (new.id, v_company_id, v_full_name, 'owner');

        return new;
      end;
      $body$;
    $fn$;
    revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
  end if;
end $$;

create or replace function public.resolve_license_service_status(p_customer_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_sub public.subscriptions;
  v_overdue_since timestamptz;
  v_days_overdue integer;
  v_free_active boolean := false;
begin
  if p_customer_id is null then
    return 'paused';
  end if;

  select * into v_sub
  from public.subscriptions s
  where s.customer_id = p_customer_id
  limit 1;

  if v_sub.id is null then
    select exists (
      select 1
      from public.tenant_modules tm
      where tm.tenant_id = p_customer_id
        and tm.module_key = 'website_kompis'
        and coalesce(tm.licensed, false) = true
        and coalesce(tm.enabled, false) = true
        and lower(coalesce(tm.status, '')) in ('enabled', 'trial', 'beta')
        and lower(coalesce(tm.website_kompis_plan, '')) = 'free'
        and lower(coalesce(tm.website_kompis_plan_state, '')) = 'active'
    ) into v_free_active;

    if v_free_active then
      return 'active';
    end if;
    return 'paused';
  end if;

  if v_sub.status in ('active', 'trialing') then
    return 'active';
  end if;

  if to_regclass('public.invoices') is not null then
    select min(inv.due_date)::timestamptz into v_overdue_since
    from public.invoices inv
    where inv.customer_id = p_customer_id
      and inv.status = 'overdue';
  end if;

  v_overdue_since := coalesce(v_overdue_since, v_sub.payment_overdue_since, v_sub.updated_at);

  if v_sub.status = 'past_due' or v_overdue_since is not null then
    v_days_overdue := greatest(
      0,
      floor(extract(epoch from (now() - coalesce(v_overdue_since, now()))) / 86400)::integer
    );
    if v_days_overdue <= 3 then
      return 'grace_period';
    end if;
    return 'paused';
  end if;

  if v_sub.status in ('paused', 'cancelled') then
    return 'paused';
  end if;

  return 'active';
end;
$$;

revoke all on function public.resolve_license_service_status(uuid) from public, anon;
grant execute on function public.resolve_license_service_status(uuid) to authenticated, service_role;


-- Same customer-relation deny list as Agent 2 public._apsf260_require_app_access.
-- paused remains billing pause and is not an administrative deny.
create or replace function public._core_customer_relation_denied(p_status text)
returns boolean
language sql
immutable
parallel safe
as $$
  select lower(coalesce(nullif(btrim(p_status), ''), 'active'))
    in ('suspended', 'cancelled', 'canceled', 'archived', 'purged', 'deleted', 'removed');
$$;

revoke all on function public._core_customer_relation_denied(text) from public, anon, authenticated;

-- Canonical commercial evidence. A NULL website_kompis_plan is not enough.
create or replace function public._direct_free_commercial_entitlement_present(p_customer_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_found boolean := false;
begin
  if p_customer_id is null then
    return false;
  end if;

  if exists (
    select 1
    from public.subscriptions s
    where s.customer_id = p_customer_id
  ) then
    return true;
  end if;

  if to_regclass('public.invoices') is not null then
    execute $q$
      select exists (
        select 1
        from public.invoices i
        where i.customer_id = $1
          and lower(coalesce(i.status, '')) in ('paid', 'open', 'overdue')
      )
    $q$ into v_found using p_customer_id;
    if v_found then
      return true;
    end if;
  end if;

  if to_regclass('public.aipify_billing_license_links') is not null then
    execute $q$
      select exists (
        select 1
        from public.aipify_billing_license_links ll
        where ll.organization_id = $1
          and lower(coalesce(ll.license_status, '')) in ('active', 'trial', 'trialing', 'lifetime')
      )
    $q$ into v_found using p_customer_id;
    if v_found then
      return true;
    end if;
  end if;

  if to_regclass('public.website_kompis_plan_events') is not null then
    execute $q$
      select exists (
        select 1
        from public.website_kompis_plan_events e
        where e.customer_id = $1
          and (
            lower(coalesce(e.plan, '')) in ('standard', 'pro')
            or lower(coalesce(e.source, '')) in ('payment', 'admin')
          )
      )
    $q$ into v_found using p_customer_id;
    if v_found then
      return true;
    end if;
  end if;

  if to_regclass('public.website_kompis_answer_events') is not null then
    execute $q$
      select exists (
        select 1
        from public.website_kompis_answer_events a
        where a.customer_id = $1
          and lower(coalesce(a.plan, '')) in ('standard', 'pro')
      )
    $q$ into v_found using p_customer_id;
    if v_found then
      return true;
    end if;
  end if;

  return false;
end;
$$;

revoke all on function public._direct_free_commercial_entitlement_present(uuid) from public, anon, authenticated;

create or replace function public._direct_free_uninitialized_module_eligible(
  p_customer_id uuid,
  p_module public.tenant_modules
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_customer_id is null or p_module.id is null then
    return false;
  end if;

  -- NULL plan alone is not eligibility.
  if nullif(btrim(coalesce(p_module.website_kompis_plan, '')), '') is not null then
    return false;
  end if;
  if nullif(btrim(coalesce(p_module.website_kompis_plan_state, '')), '') is not null then
    return false;
  end if;
  if coalesce(p_module.licensed, false) is not true
     or coalesce(p_module.enabled, false) is not true
     or lower(coalesce(p_module.status, '')) not in ('enabled', 'trial', 'beta') then
    return false;
  end if;
  if p_module.expires_at is not null and p_module.expires_at <= now() then
    return false;
  end if;
  if p_module.website_kompis_paid_through_at is not null
     or nullif(btrim(coalesce(p_module.website_kompis_billing_interval, '')), '') is not null
     or nullif(btrim(coalesce(p_module.website_kompis_pending_plan, '')), '') is not null then
    return false;
  end if;
  if coalesce(p_module.settings, '{}'::jsonb) ? 'answer_quota' then
    return false;
  end if;
  if coalesce(p_module.metadata, '{}'::jsonb) ? 'delivery_model'
     or coalesce(p_module.metadata, '{}'::jsonb) ? 'parent_license_id' then
    return false;
  end if;
  if public._direct_free_commercial_entitlement_present(p_customer_id) then
    return false;
  end if;

  return true;
end;
$$;

revoke all on function public._direct_free_uninitialized_module_eligible(uuid, public.tenant_modules) from public, anon, authenticated;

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
  v_initialized boolean := false;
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

    -- Existing initialized or otherwise protected accounts keep entitlement,
    -- quota, and administrative status. Eligible uninitialized rows continue
    -- to first Free initialization below.
    if v_module.id is not null
       and (
         v_skip_reason is not null
         or not public._direct_free_uninitialized_module_eligible(v_customer.id, v_module)
       ) then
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
          or v_paid_plan = 'lifetime'
          or public._direct_free_commercial_entitlement_present(v_customer.id),
        'preserved_suspended', lower(coalesce(v_module.website_kompis_plan_state, '')) in ('suspended', 'cancelled')
          or lower(coalesce(v_module.status, '')) in ('disabled', 'revoked')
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
        if v_module.id is not null
           and (
             v_skip_reason is not null
             or not public._direct_free_uninitialized_module_eligible(v_customer.id, v_module)
           ) then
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

  if v_module.id is null then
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
  end if;

  select * into v_module
  from public.tenant_modules tm
  where tm.tenant_id = v_customer.id
    and tm.module_key = 'website_kompis'
  limit 1;

  -- Existing uninitialized rows eligible for Free receive the first Free plan
  -- and quota in place. No duplicate module row is created. Existing quota is kept.
  if v_module.id is not null
     and v_skip_reason is null
     and public._direct_free_uninitialized_module_eligible(v_customer.id, v_module) then
    update public.tenant_modules tm
       set website_kompis_plan = 'free',
           website_kompis_plan_state = 'active',
           website_kompis_plan_version = coalesce(tm.website_kompis_plan_version, 0) + 1,
           settings = case
             when coalesce(tm.settings, '{}'::jsonb) ? 'answer_quota' then tm.settings
             else coalesce(tm.settings, '{}'::jsonb)
               || jsonb_build_object('answer_quota', 150, 'quota_kind', 'lifetime_total')
           end,
           enabled_at = coalesce(tm.enabled_at, now()),
           metadata = coalesce(tm.metadata, '{}'::jsonb)
             || jsonb_build_object('source', 'direct_free_registration', 'domain_required', false),
           updated_at = now()
     where tm.id = v_module.id
       and tm.module_key = 'website_kompis'
       and tm.website_kompis_plan is null
       and not (coalesce(tm.settings, '{}'::jsonb) ? 'answer_quota')
    returning * into v_module;
    v_initialized := v_module.id is not null
      and lower(coalesce(v_module.website_kompis_plan, '')) = 'free';

    if v_initialized
       and to_regclass('public.website_kompis_plan_events') is not null then
      execute $q$
        insert into public.website_kompis_plan_events (
          customer_id, plan, plan_state, source, event_id, idempotency_key,
          payload_hash, actor_auth_user_id, plan_version, lifecycle_action
        ) values (
          $1, 'free', 'active', 'registration', $2, $2, $3, $4, $5, 'plan_write'
        )
        on conflict (customer_id, idempotency_key) do nothing
      $q$
      using
        v_customer.id,
        'direct-free-v4-' || replace(v_customer.id::text, '-', ''),
        md5(v_customer.id::text || '|free|active|registration'),
        v_auth_id,
        v_module.website_kompis_plan_version;
    end if;

    select * into v_module
    from public.tenant_modules tm
    where tm.tenant_id = v_customer.id
      and tm.module_key = 'website_kompis'
    limit 1;
  end if;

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
    'preserved_paid', false,
    'initialized_uninitialized', v_initialized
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

do $$
begin
  if to_regprocedure('public.get_platform_portal_licenses_overview()') is null
     or to_regprocedure('public._ppsf258_require_platform_access()') is null then
    return;
  end if;

  execute $ov$
create or replace function public.get_platform_portal_licenses_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $body$
declare
  v_payload jsonb;
begin
  perform public._ppsf258_require_platform_access();

  with scoped as (
    select
      o.id as organization_id,
      cu.id as customer_id,
      co.id as company_id,
      coalesce(
        nullif(btrim(co.name), ''),
        nullif(btrim(cu.company_name), ''),
        nullif(btrim(o.name), ''),
        nullif(btrim(o.slug), ''),
        'Customer'
      ) as company_name,
      nullif(btrim(o.slug), '') as customer_key,
      nullif(btrim(cu.organization_number), '') as registration_number,
      nullif(upper(btrim(cu.country)), '') as country_code
    from public.organizations o
    join public.customers cu on cu.id = o.id
    join public.companies co on co.id = cu.company_id
    where coalesce(co.is_platform, false) = false
      and co.id <> '2697c432-d03d-44f6-839c-66200fd20b55'::uuid
      and o.id <> '97a4bbcd-a223-47bd-9a3e-eadab02aaf1c'::uuid
      and co.id <> '9a2a6eab-e47d-4473-9fd5-baee226d4db7'::uuid
      and lower(coalesce(o.slug, '')) <> 'my-company-1'
      and lower(coalesce(co.slug, '')) <> 'my-company-1'
  ),
  primary_subscription as (
    select distinct on (s.customer_id)
      s.customer_id,
      s.status,
      s.plan_name,
      s.plan_key,
      s.plan_type,
      s.billing_cycle
    from public.subscriptions s
    join scoped sc on sc.customer_id = s.customer_id
    order by
      s.customer_id,
      case lower(coalesce(s.status, ''))
        when 'active' then 1
        when 'trialing' then 2
        when 'past_due' then 3
        when 'unpaid' then 4
        when 'paused' then 5
        when 'suspended' then 6
        else 7
      end,
      s.updated_at desc nulls last,
      s.created_at desc nulls last,
      s.id asc
  ),
  billing_license_rows as (
    select
      ll.id as license_id,
      sc.customer_id,
      sc.company_id,
      sc.customer_key,
      sc.company_name,
      sc.registration_number,
      sc.country_code,
      nullif(btrim(ll.license_type), '') as license_product_code,
      nullif(btrim(ll.license_status), '') as license_status,
      public._ube586_mask_license_key(ll.license_key) as masked_license_key,
      nullif(btrim(ps.status), '') as agreement_status,
      case
        when ps.customer_id is null then null
        when lower(coalesce(ps.plan_key, '')) = 'lifetime'
          or lower(coalesce(ps.plan_type, '')) = 'lifetime'
          or lower(coalesce(ps.billing_cycle, '')) = 'lifetime'
        then 'lifetime'
        when lower(coalesce(ps.billing_cycle, '')) in ('yearly', 'annual') then 'yearly'
        when lower(coalesce(ps.billing_cycle, '')) = 'monthly' then 'monthly'
        else nullif(btrim(ps.billing_cycle), '')
      end as agreement_duration,
      nullif(btrim(ps.plan_name), '') as agreement_name,
      nullif(btrim(ll.domain_reference), '') as domain_hostname,
      lcd.domain_status,
      lcd.domain_verified,
      lcd.installation_id,
      lcd.install_id,
      lcd.installation_status,
      public._platform_portal_derive_license_provisioning_status(
        ll.domain_reference,
        lcd.installation_id,
        lcd.installation_status
      ) as provisioning_status,
      coalesce(svc.active_service_count, 0) as active_service_count,
      svc.website_kompis_status,
      ll.created_at,
      lower(coalesce(ll.license_status, '')) as status_l
    from public.aipify_billing_license_links ll
    join scoped sc on sc.organization_id = ll.organization_id
    left join primary_subscription ps on ps.customer_id = sc.customer_id
    left join lateral (
      select
        nullif(btrim(cd.status), '') as domain_status,
        (
          lower(coalesce(cd.verification_status, '')) = 'verified'
          or cd.verified_at is not null
        ) as domain_verified,
        cd.installation_id,
        cd.installation_id as install_id,
        i.status as installation_status
      from public.customer_domains cd
      left join public.installations i on i.id = cd.installation_id
      where cd.customer_id = sc.customer_id
        and nullif(btrim(ll.domain_reference), '') is not null
        and lower(btrim(cd.domain)) = lower(btrim(ll.domain_reference))
        and lower(coalesce(cd.status, '')) <> 'removed'
      order by cd.created_at desc nulls last, cd.id asc
      limit 1
    ) lcd on true
    left join lateral (
      select
        (
          select count(tm.id)::integer
          from public.tenant_modules tm
          where tm.tenant_id = sc.customer_id
            and coalesce(tm.enabled, false) = true
            and lower(coalesce(tm.status, '')) in ('enabled', 'active')
        ) as active_service_count,
        case
          when exists (
            select 1
            from public.tenant_modules tm2
            join public.tenant_public_companion_install_config cfg
              on cfg.tenant_id = tm2.tenant_id
            join public.installations inst
              on inst.id = cfg.install_id
             and (inst.customer_id = sc.customer_id or inst.company_id = sc.company_id)
            where tm2.tenant_id = sc.customer_id
              and tm2.module_key = 'website_kompis'
              and coalesce(tm2.licensed, false) = true
              and coalesce(tm2.enabled, false) = true
              and lower(coalesce(tm2.status, '')) = 'enabled'
              and coalesce((cfg.config ->> 'enabled')::boolean, false) = true
          ) then 'active'
          when exists (
            select 1
            from public.tenant_modules tm3
            where tm3.tenant_id = sc.customer_id
              and tm3.module_key = 'website_kompis'
              and lower(coalesce(tm3.status, '')) in ('suspended', 'revoked', 'disabled')
          ) then 'suspended'
          else 'not_ready'
        end as website_kompis_status
    ) svc on true
  ),
  free_license_rows as (
    select
      tm.id as license_id,
      sc.customer_id,
      sc.company_id,
      sc.customer_key,
      sc.company_name,
      sc.registration_number,
      sc.country_code,
      'website_kompis'::text as license_product_code,
      case
        when lower(coalesce(tm.website_kompis_plan_state, '')) = 'active' then 'active'
        when lower(coalesce(tm.website_kompis_plan_state, '')) = 'suspended' then 'suspended'
        when lower(coalesce(tm.website_kompis_plan_state, '')) = 'cancelled' then 'cancelled'
        else 'pending'
      end as license_status,
      null::text as masked_license_key,
      null::text as agreement_status,
      null::text as agreement_duration,
      null::text as agreement_name,
      d.domain_hostname,
      d.domain_status,
      d.domain_verified,
      d.installation_id,
      d.install_id,
      d.installation_status,
      case
        when d.domain_hostname is null then 'unconnected'
        else public._platform_portal_derive_license_provisioning_status(
          d.domain_hostname,
          d.installation_id,
          d.installation_status
        )
      end as provisioning_status,
      coalesce(svc.active_service_count, 0) as active_service_count,
      case
        when lower(coalesce(tm.website_kompis_plan_state, '')) = 'active' then 'active'
        when lower(coalesce(tm.website_kompis_plan_state, '')) in ('suspended', 'cancelled') then 'suspended'
        else 'not_ready'
      end as website_kompis_status,
      tm.created_at,
      case
        when lower(coalesce(tm.website_kompis_plan_state, '')) = 'active' then 'active'
        when lower(coalesce(tm.website_kompis_plan_state, '')) = 'suspended' then 'suspended'
        when lower(coalesce(tm.website_kompis_plan_state, '')) = 'cancelled' then 'cancelled'
        else 'pending'
      end as status_l
    from public.tenant_modules tm
    join scoped sc on sc.customer_id = tm.tenant_id
    left join lateral (
      select
        nullif(btrim(cd.domain), '') as domain_hostname,
        nullif(btrim(cd.status), '') as domain_status,
        (
          lower(coalesce(cd.verification_status, '')) = 'verified'
          or cd.verified_at is not null
        ) as domain_verified,
        cd.installation_id,
        cd.installation_id as install_id,
        i.status as installation_status
      from public.customer_domains cd
      left join public.installations i on i.id = cd.installation_id
      where cd.customer_id = sc.customer_id
        and lower(coalesce(cd.status, '')) <> 'removed'
      order by cd.created_at desc nulls last, cd.id asc
      limit 1
    ) d on true
    left join lateral (
      select count(tm2.id)::integer as active_service_count
      from public.tenant_modules tm2
      where tm2.tenant_id = sc.customer_id
        and coalesce(tm2.enabled, false) = true
        and lower(coalesce(tm2.status, '')) in ('enabled', 'active')
    ) svc on true
    where tm.module_key = 'website_kompis'
      and lower(coalesce(tm.website_kompis_plan, '')) in ('free', 'standard', 'pro')
      and not exists (
        select 1
        from public.aipify_billing_license_links ll
        where ll.organization_id = sc.organization_id
          and lower(coalesce(ll.license_type, '')) = 'website_kompis'
      )
  ),
  license_rows as (
    select * from billing_license_rows
    union all
    select * from free_license_rows
  ),
  classified as (
    select
      lr.*,
      lower(coalesce(lr.provisioning_status, '')) as prov_l,
      (
        lr.status_l in ('suspended', 'revoked', 'expired')
        or lower(coalesce(lr.provisioning_status, '')) in (
          'failed',
          'requires_domain',
          'requires_installation'
        )
      ) as needs_attention,
      (lower(coalesce(lr.provisioning_status, '')) = 'ready_for_activation') as is_ready,
      (lower(coalesce(lr.provisioning_status, '')) in ('active', 'provisioned')) as is_active_setup
    from license_rows lr
  ),
  license_json as (
    select
      coalesce(
        jsonb_agg(
          jsonb_build_object(
            'license_id', c.license_id,
            'customer_id', c.customer_id,
            'company_id', c.company_id,
            'customer_key', c.customer_key,
            'company_name', c.company_name,
            'registration_number', c.registration_number,
            'country_code', c.country_code,
            'license_product_code', c.license_product_code,
            'license_status', c.license_status,
            'provisioning_status', c.provisioning_status,
            'masked_license_key', c.masked_license_key,
            'agreement', jsonb_build_object(
              'status', c.agreement_status,
              'duration', c.agreement_duration,
              'name', c.agreement_name
            ),
            'domain', jsonb_build_object(
              'hostname', c.domain_hostname,
              'status', c.domain_status,
              'verified', c.domain_verified
            ),
            'installation', jsonb_build_object(
              'id', c.installation_id,
              'install_id', c.install_id,
              'status', c.installation_status
            ),
            'services', jsonb_build_object(
              'active_count', c.active_service_count,
              'website_kompis_status', c.website_kompis_status
            ),
            'created_at', c.created_at,
            'activated_at', null,
            'expires_at', null
          )
          order by lower(c.company_name), c.license_id
        ),
        '[]'::jsonb
      ) as licenses
    from classified c
  ),
  metrics as (
    select jsonb_build_object(
      'total_licenses', count(*)::integer,
      'active_licenses', count(*) filter (where status_l = 'active')::integer,
      'pending_licenses', count(*) filter (where status_l = 'pending')::integer,
      'attention_licenses', count(*) filter (where needs_attention)::integer,
      'ready_for_activation_licenses', count(*) filter (where is_ready)::integer,
      'active_setup_licenses', count(*) filter (where is_active_setup)::integer
    ) as metrics
    from classified
  )
  select jsonb_build_object(
    'generated_at', now(),
    'metrics', m.metrics,
    'licenses', lj.licenses
  )
  into v_payload
  from metrics m
  cross join license_json lj;

  return coalesce(v_payload, jsonb_build_object(
    'generated_at', now(),
    'metrics', jsonb_build_object(
      'total_licenses', 0,
      'active_licenses', 0,
      'pending_licenses', 0,
      'attention_licenses', 0,
      'ready_for_activation_licenses', 0,
      'active_setup_licenses', 0
    ),
    'licenses', '[]'::jsonb
  ));
end;
$body$;
  $ov$;

  revoke all on function public.get_platform_portal_licenses_overview() from public, anon;
  grant execute on function public.get_platform_portal_licenses_overview() to authenticated;
end $$;
