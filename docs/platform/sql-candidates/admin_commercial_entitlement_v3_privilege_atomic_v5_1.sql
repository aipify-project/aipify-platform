-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES (Production)
-- Token: YES_PRODUCTION_ADMIN_COMMERCIAL_ENTITLEMENT_V3_PRIVILEGE_ATOMIC_V5_1
-- Environment: Production Core qbcqoixhrvhnuwphefvw
-- Staging already verified separately.
--
-- ATOMIC: entitlement expired re-grant V3 + privilege revoke in ONE transaction.
-- Ensures the insecure authenticated EXECUTE grant cannot remain or reopen.
-- Never re-grants EXECUTE to authenticated.

begin;

-- ===== entitlement expired re-grant V3 =====
-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES (Production)
-- Token: YES_STAGING_ADMIN_COMMERCIAL_ENTITLEMENT_EXPIRED_REGRANT_V3
-- Environment: Staging Core ONLY for verification — auedugihkduoaikfusqe
-- Forbidden without separate Production YES: qbcqoixhrvhnuwphefvw
--
-- Defect: expired trial (expires_at past) left status=active blocks re-grant via
-- admin_commercial_product_entitlements_active_product_uidx (unique where status=active).
-- Fix: reconcile those rows to status=expired before insert; preserve history.
-- Apply AFTER corrected_v2 on Staging. Additive REPLACE only. Zero real customer grants.
create or replace function public._admin_commercial_reconcile_expired_active_entitlements(
  p_organization_id uuid,
  p_product_key text
)
returns integer
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_count integer := 0;
begin
  update public.admin_commercial_product_entitlements e
  set status = 'expired',
      updated_at = now(),
      metadata = coalesce(e.metadata, '{}'::jsonb) || jsonb_build_object(
        'expired_reconciled_at', now(),
        'expire_reason', 'expires_at_passed_before_regrant'
      )
  where e.organization_id = p_organization_id
    and e.product_key = lower(trim(coalesce(p_product_key, '')))
    and e.status = 'active'
    and coalesce(e.lifetime, false) = false
    and e.expires_at is not null
    and e.expires_at <= now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$function$;

revoke all on function public._admin_commercial_reconcile_expired_active_entitlements(uuid, text)
  from public, anon, authenticated;
grant execute on function public._admin_commercial_reconcile_expired_active_entitlements(uuid, text)
  to authenticated;


create or replace function public.admin_provision_product_entitlement(
  p_organization_id uuid,
  p_product_key text,
  p_license_type text,
  p_capacity integer,
  p_expires_at timestamptz,
  p_lifetime boolean,
  p_reason text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_role text := coalesce(auth.role(), '');
  v_product text := lower(trim(coalesce(p_product_key, '')));
  v_type text := lower(trim(coalesce(p_license_type, '')));
  v_reason text := trim(coalesce(p_reason, ''));
  v_key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
  v_module text;
  v_lifetime boolean := coalesce(p_lifetime, false);
  v_expires timestamptz := p_expires_at;
  v_existing public.admin_commercial_product_entitlements%rowtype;
  v_paid_block int;
  v_row public.admin_commercial_product_entitlements%rowtype;
  v_shared_addon boolean := false;
  v_projected boolean := false;
begin
  if not (v_role = 'authenticated' and coalesce(public.is_platform_admin(), false)) then
    raise exception 'forbidden';
  end if;

  if v_product = 'design_pack' then
    raise exception 'design_pack_site_scope_required';
  end if;
  if p_organization_id is null then
    raise exception 'organization_required';
  end if;
  if char_length(v_reason) < 8 then
    raise exception 'reason_required';
  end if;
  if v_key is null or char_length(v_key) < 8 then
    raise exception 'idempotency_required';
  end if;

  v_module := public._admin_commercial_module_key(v_product);
  if v_module is null then
    raise exception 'product_unsupported';
  end if;
  if v_type not in ('subscription', 'lifetime', 'trial', 'admin_manual') then
    raise exception 'license_type_unsupported';
  end if;
  if v_lifetime then
    v_expires := null;
    if v_type <> 'lifetime' and v_type <> 'admin_manual' then
      v_type := 'lifetime';
    end if;
  elsif v_expires is not null and v_expires <= now() then
    raise exception 'expires_at_in_past';
  end if;
  if v_lifetime and p_expires_at is not null then
    raise exception 'lifetime_and_expiry_conflict';
  end if;
  -- Trials must have bounded expiry
  if v_type = 'trial' and (v_lifetime or v_expires is null) then
    raise exception 'trial_requires_expires_at';
  end if;

  if not public._admin_commercial_dependencies_satisfied(p_organization_id, v_product) then
    return jsonb_build_object(
      'ok', false,
      'error', 'primary_dependency_required',
      'product_key', v_product,
      'message', 'Required primary product / program is not effectively licensed for this organization'
    );
  end if;

  v_shared_addon := public._admin_commercial_is_shared_primary_addon(v_product);

  select * into v_existing
  from public.admin_commercial_product_entitlements
  where organization_id = p_organization_id and idempotency_key = v_key;
  if found then
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'entitlement_id', v_existing.id,
      'product_key', v_existing.product_key,
      'module_key', v_existing.module_key,
      'status', v_existing.status
    );
  end if;

  if to_regclass('public.tenant_modules') is not null and not v_shared_addon then
    select count(*) into v_paid_block
    from public.tenant_modules tm
    where tm.tenant_id = p_organization_id
      and tm.module_key = v_module
      and tm.licensed is true
      and tm.enabled is true
      and coalesce(tm.metadata->>'source', '') in ('paid_subscription', 'stripe', 'checkout')
      and (
        coalesce(tm.metadata->>'lifetime', 'false') = 'true'
        or tm.expires_at is null
        or tm.expires_at > now()
      );
    if v_paid_block > 0 then
      return jsonb_build_object(
        'ok', false,
        'error', 'paid_entitlement_exists',
        'message', 'Refusing admin grant over an active paid product entitlement',
        'module_key', v_module
      );
    end if;
  end if;

  -- Reconcile expired-but-still-active rows so partial unique active index allows re-grant.
  -- Preserves history (status → expired); never deletes.
  perform public._admin_commercial_reconcile_expired_active_entitlements(
    p_organization_id, v_product
  );

  if exists (
    select 1 from public.admin_commercial_product_entitlements e
    where e.organization_id = p_organization_id
      and e.product_key = v_product
      and e.status = 'active'
      and (
        coalesce(e.lifetime, false) = true
        or e.expires_at is null
        or e.expires_at > now()
      )
  ) then
    return jsonb_build_object(
      'ok', false,
      'error', 'active_admin_entitlement_exists',
      'message', 'Revoke existing admin entitlement before granting a new one'
    );
  end if;

  insert into public.admin_commercial_product_entitlements (
    organization_id, product_key, license_type, source, capacity, expires_at, lifetime,
    status, reason, actor_user_id, idempotency_key, module_key, metadata
  ) values (
    p_organization_id, v_product, v_type, 'admin_manual', p_capacity, v_expires, v_lifetime,
    'active', v_reason, auth.uid(), v_key, v_module,
    jsonb_build_object(
      'source', 'admin_manual',
      'creates_revenue', false,
      'capacity', p_capacity,
      'lifetime', v_lifetime,
      'shared_primary_addon', v_shared_addon
    )
  )
  returning * into v_row;

  if to_regclass('public.tenant_modules') is null then
    update public.admin_commercial_product_entitlements
    set status = 'revoked', updated_at = now(),
        metadata = metadata || jsonb_build_object('revoke_reason', 'tenant_modules_unavailable')
    where id = v_row.id;
    return jsonb_build_object(
      'ok', false,
      'error', 'tenant_modules_unavailable',
      'entitlement_id', v_row.id
    );
  end if;

  if v_shared_addon then
    if not public._admin_commercial_module_effective(p_organization_id, array[v_module]::text[]) then
      update public.admin_commercial_product_entitlements
      set status = 'revoked', updated_at = now(),
          metadata = metadata || jsonb_build_object('revoke_reason', 'primary_module_missing_or_expired')
      where id = v_row.id;
      return jsonb_build_object(
        'ok', false,
        'error', 'primary_dependency_required',
        'message', 'Shared add-on requires an effective primary module license'
      );
    end if;

    update public.tenant_modules tm
    set metadata = coalesce(tm.metadata, '{}'::jsonb) || jsonb_build_object(
          'addon_entitlements', coalesce(tm.metadata->'addon_entitlements', '[]'::jsonb) ||
            jsonb_build_array(jsonb_build_object(
              'entitlement_id', v_row.id,
              'product_key', v_product,
              'capacity', p_capacity,
              'granted_at', now()
            )),
          'last_addon_product_key', v_product,
          'last_addon_entitlement_id', v_row.id
        ),
        updated_at = now()
    where tm.tenant_id = p_organization_id
      and tm.module_key = v_module
      and tm.licensed is true
      and tm.enabled is true
      and (tm.expires_at is null or tm.expires_at > now());
    v_projected := found;
  else
    if exists (
      select 1 from public.tenant_modules tm
      where tm.tenant_id = p_organization_id
        and tm.module_key = v_module
        and tm.licensed is true
        and coalesce(tm.metadata->>'source', '') in ('paid_subscription', 'stripe', 'checkout')
    ) then
      update public.admin_commercial_product_entitlements
      set status = 'revoked', updated_at = now(),
          metadata = metadata || jsonb_build_object('revoke_reason', 'paid_entitlement_race')
      where id = v_row.id;
      return jsonb_build_object(
        'ok', false,
        'error', 'paid_entitlement_exists',
        'message', 'Paid entitlement won race — admin grant rolled back'
      );
    end if;

    insert into public.tenant_modules (
      tenant_id, module_key, enabled, licensed, status, activated_at, expires_at, metadata, updated_at
    ) values (
      p_organization_id,
      v_module,
      true,
      true,
      'enabled',
      now(),
      case when v_lifetime then null else v_expires end,
      jsonb_build_object(
        'source', 'admin_manual',
        'entitlement_id', v_row.id,
        'product_key', v_product,
        'license_type', v_type,
        'capacity', p_capacity,
        'lifetime', v_lifetime,
        'creates_revenue', false
      ),
      now()
    )
    on conflict (tenant_id, module_key) do update
      set enabled = true,
          licensed = true,
          status = 'enabled',
          activated_at = coalesce(public.tenant_modules.activated_at, now()),
          expires_at = case
            -- A) Preserve genuine lifetime / paid open-ended rights
            when public.tenant_modules.expires_at is null
                 and public.tenant_modules.licensed is true
                 and public.tenant_modules.enabled is true
                 and (
                   coalesce(public.tenant_modules.metadata->>'lifetime', 'false') = 'true'
                   or coalesce(public.tenant_modules.metadata->>'license_type', '') = 'lifetime'
                   or coalesce(public.tenant_modules.metadata->>'source', '')
                        in ('paid_subscription', 'stripe', 'checkout')
                 )
              then null
            -- Disabled / unlicensed NULL expiry is NOT lifetime — apply grant window
            when public.tenant_modules.expires_at is null
                 and (
                   public.tenant_modules.licensed is not true
                   or public.tenant_modules.enabled is not true
                 )
              then excluded.expires_at
            -- New grant is lifetime: do not wipe a still-valid dated window unless
            -- caller explicitly requested lifetime (excluded.expires_at is null)
            when excluded.expires_at is null and coalesce(excluded.metadata->>'lifetime', 'false') = 'true'
              then null
            when excluded.expires_at is null
              then public.tenant_modules.expires_at
            when public.tenant_modules.expires_at is null
              then excluded.expires_at
            -- Never shorten an existing valid window
            else greatest(public.tenant_modules.expires_at, excluded.expires_at)
          end,
          metadata = coalesce(public.tenant_modules.metadata, '{}'::jsonb) || excluded.metadata,
          updated_at = now()
    where coalesce(public.tenant_modules.metadata->>'source', '')
          not in ('paid_subscription', 'stripe', 'checkout');

    select exists (
      select 1 from public.tenant_modules tm
      where tm.tenant_id = p_organization_id
        and tm.module_key = v_module
        and tm.licensed is true
        and tm.enabled is true
        and coalesce(tm.metadata->>'entitlement_id', '') = v_row.id::text
        and (
          case
            when v_lifetime then tm.expires_at is null
            when v_expires is not null then tm.expires_at is not null
              and tm.expires_at >= v_expires
            else true
          end
        )
    ) into v_projected;
  end if;

  -- C) Never report success with an active entitlement that did not project
  if not coalesce(v_projected, false) then
    update public.admin_commercial_product_entitlements
    set status = 'revoked', updated_at = now(),
        metadata = metadata || jsonb_build_object('revoke_reason', 'projection_failed')
    where id = v_row.id;
    return jsonb_build_object(
      'ok', false,
      'error', 'projection_failed',
      'message', 'tenant_modules projection failed — entitlement revoked',
      'entitlement_id', v_row.id
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'entitlement_id', v_row.id,
    'product_key', v_product,
    'module_key', v_module,
    'licensed', true,
    'expires_at', v_expires,
    'lifetime', v_lifetime,
    'capacity', p_capacity,
    'shared_primary_addon', v_shared_addon,
    'creates_revenue', false
  );
end;
$function$;

revoke all on function public.admin_provision_product_entitlement(
  uuid, text, text, integer, timestamptz, boolean, text, text
) from public, anon;
grant execute on function public.admin_provision_product_entitlement(
  uuid, text, text, integer, timestamptz, boolean, text, text
) to authenticated;

-- ===== privilege fix V4 (revoke authenticated) =====
-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES (Production)
-- Token: YES_STAGING_ADMIN_COMMERCIAL_ENTITLEMENT_RECONCILE_PRIVILEGE_FIX_V4
-- Environment: Staging first — auedugihkduoaikfusqe
-- Forbidden without separate Production YES: qbcqoixhrvhnuwphefvw
--
-- Defect: _admin_commercial_reconcile_expired_active_entitlements was GRANTed
-- EXECUTE to authenticated. As SECURITY DEFINER, any authenticated tenant could
-- call it with another organization's id and mutate entitlements.
--
-- Fix: revoke from public/anon/authenticated. Keep callable only from
-- SECURITY DEFINER owner path inside admin_provision_product_entitlement
-- (platform_admin gated). Optional service_role for controlled Staging harness.
revoke all on function public._admin_commercial_reconcile_expired_active_entitlements(uuid, text)
  from public, anon, authenticated;

-- Do not re-grant to authenticated. Owner of admin_provision (security definer)
-- retains internal execute. service_role may call for Staging verify only.
grant execute on function public._admin_commercial_reconcile_expired_active_entitlements(uuid, text)
  to service_role;

comment on function public._admin_commercial_reconcile_expired_active_entitlements(uuid, text) is
  'INTERNAL: expire stale active entitlements before re-grant. Not callable by ordinary authenticated tenants. Invoked only from platform-admin-gated admin_provision_product_entitlement.';

commit;
