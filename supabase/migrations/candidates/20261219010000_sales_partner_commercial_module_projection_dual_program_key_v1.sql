-- CANDIDATE ONLY — do not apply without exact owner YES naming this file + SHA256.
-- Token (Staging): YES_SP_COMMERCIAL_MODULE_PROJECTION_DUAL_PROGRAM_KEY_STAGING
-- Token (Production, later): YES_SP_COMMERCIAL_MODULE_PROJECTION_DUAL_PROGRAM_KEY_PRODUCTION
--
-- PURPOSE
-- Project tenant_modules.sales_partner_commercial for operational kind=tenant_commercial
-- programs whether the stored program_key is tenant_commercial (merchant writers) or
-- tenant_sales_partner_program (paid activation). Do not rename stored program keys.
-- Do not create a parallel entitlement system. License + program remain SoR.
-- Module projection alone never grants access.
--
-- ALSO
-- Payment and admin-assign lookups currently require program_key=tenant_sales_partner_program.
-- Unique is (owner_tenant_id, program_key), so those writers would insert a second
-- tenant_commercial program on a merchant that already stores program_key=tenant_commercial.
-- This candidate reuses the existing operational program and keeps its stored key.
-- New programs still insert program_key=tenant_sales_partner_program.
-- Identity canonicalization on activate is preserved.
--
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw

begin;

do $preflight$
begin
  if to_regclass('public.sales_partner_programs') is null then
    raise exception 'dependency_missing_sales_partner_programs' using errcode = 'P0001';
  end if;
  if to_regclass('public.sales_partner_program_licenses') is null then
    raise exception 'dependency_missing_sales_partner_program_licenses' using errcode = 'P0001';
  end if;
  if to_regclass('public.tenant_modules') is null then
    raise exception 'dependency_missing_tenant_modules' using errcode = 'P0001';
  end if;
  if to_regprocedure('public.ensure_sales_partner_commercial_module_projection(uuid)') is null then
    raise exception 'dependency_missing_ensure_sales_partner_commercial_module_projection' using errcode = 'P0001';
  end if;
  if to_regprocedure('public.activate_sales_partner_commercial_license_from_payment(uuid,text,text,text,uuid)') is null then
    raise exception 'dependency_missing_activate_sales_partner_commercial_license_from_payment' using errcode = 'P0001';
  end if;
  if not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'admin_assign_sales_partner_commercial_license'
  ) then
    raise exception 'dependency_missing_admin_assign_sales_partner_commercial_license' using errcode = 'P0001';
  end if;
end
$preflight$;

create or replace function public.ensure_sales_partner_commercial_module_projection(
  p_owner_tenant_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_owner_tenant_id is null then
    return;
  end if;

  -- Project only when license SoR is operational. Match merchant and paid keys.
  -- Do not rename stored program_key values.
  if not exists (
    select 1
    from public.sales_partner_programs p
    join public.sales_partner_program_licenses l on l.id = p.license_id
    where p.owner_tenant_id = p_owner_tenant_id
      and p.kind = 'tenant_commercial'
      and p.program_key in ('tenant_commercial', 'tenant_sales_partner_program')
      and p.active is true
      and l.status in ('active', 'grace_period')
      and (l.expires_at is null or l.expires_at > now())
  ) then
    return;
  end if;

  if to_regclass('public.tenant_modules') is null then
    return;
  end if;

  insert into public.tenant_modules (
    tenant_id, module_key, suite_key, licensed, enabled, status, activated_at, updated_at
  ) values (
    p_owner_tenant_id,
    'sales_partner_commercial',
    'sales_growth',
    true,
    true,
    'enabled',
    now(),
    now()
  )
  on conflict (tenant_id, module_key) do update set
    licensed = true,
    enabled = true,
    status = 'enabled',
    suite_key = coalesce(public.tenant_modules.suite_key, 'sales_growth'),
    activated_at = coalesce(public.tenant_modules.activated_at, now()),
    updated_at = now();
end;
$$;

revoke all on function public.ensure_sales_partner_commercial_module_projection(uuid)
  from public, anon, authenticated;

do $activate_patch$
declare
  v_def text;
  v_old_lookup text := $old$
    and p.kind = 'tenant_commercial'
    and p.program_key = 'tenant_sales_partner_program'
  order by l.created_at desc
$old$;
  v_new_lookup text := $new$
    and p.kind = 'tenant_commercial'
    and p.program_key in ('tenant_commercial', 'tenant_sales_partner_program')
  order by p.created_at asc
$new$;
  v_old_insert text := $old$
  insert into public.sales_partner_programs (
    owner_tenant_id, program_key, kind, license_id, active
  ) values (
    p_owner_tenant_id, 'tenant_sales_partner_program', 'tenant_commercial', v_license.id, true
  )
  on conflict (owner_tenant_id, program_key) do update set
    kind = 'tenant_commercial',
    license_id = excluded.license_id,
    active = true
  returning * into v_program;
$old$;
  v_new_insert text := $new$
  select * into v_program
  from public.sales_partner_programs
  where owner_tenant_id = p_owner_tenant_id
    and kind = 'tenant_commercial'
    and program_key in ('tenant_commercial', 'tenant_sales_partner_program')
  order by created_at asc
  limit 1;

  if v_program.id is not null then
    update public.sales_partner_programs
    set license_id = v_license.id,
        active = true
    where id = v_program.id
    returning * into v_program;
  else
    insert into public.sales_partner_programs (
      owner_tenant_id, program_key, kind, license_id, active
    ) values (
      p_owner_tenant_id, 'tenant_sales_partner_program', 'tenant_commercial', v_license.id, true
    )
    returning * into v_program;
  end if;
$new$;
  v_old_idempotent text := $old$
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'license_id', v_existing.license_id,
      'program_id', v_existing.program_id,
      'license_level_key', v_existing.license_level_key
    );
$old$;
  v_new_idempotent text := $new$
    perform public.ensure_sales_partner_commercial_module_projection(p_owner_tenant_id);
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'license_id', v_existing.license_id,
      'program_id', v_existing.program_id,
      'license_level_key', v_existing.license_level_key,
      'module_projected', true
    );
$new$;
  v_old_success_tail text := $old$
  insert into public.sales_partner_paid_license_activations (
    payment_ref, owner_tenant_id, license_level_key, stripe_price_id, license_id, program_id
  ) values (
    v_pay, p_owner_tenant_id, v_key, v_stripe, v_license.id, v_program.id
  );

  return jsonb_build_object(
$old$;
  v_new_success_tail text := $new$
  insert into public.sales_partner_paid_license_activations (
    payment_ref, owner_tenant_id, license_level_key, stripe_price_id, license_id, program_id
  ) values (
    v_pay, p_owner_tenant_id, v_key, v_stripe, v_license.id, v_program.id
  );

  perform public.ensure_sales_partner_commercial_module_projection(p_owner_tenant_id);

  return jsonb_build_object(
$new$;
begin
  v_def := pg_get_functiondef('public.activate_sales_partner_commercial_license_from_payment(uuid,text,text,text,uuid)'::regprocedure);

  if position('_sp_canonical_auth_user_id' in v_def) = 0 then
    raise exception 'activate_identity_canonicalization_missing' using errcode = 'P0001';
  end if;

  if position(v_old_lookup in v_def) = 0 then
    raise exception 'activate_lookup_block_mismatch' using errcode = 'P0001';
  end if;
  v_def := replace(v_def, v_old_lookup, v_new_lookup);

  if position(v_old_insert in v_def) = 0 then
    raise exception 'activate_insert_block_mismatch' using errcode = 'P0001';
  end if;
  v_def := replace(v_def, v_old_insert, v_new_insert);

  if position('ensure_sales_partner_commercial_module_projection' in v_def) = 0 then
    if position(v_old_idempotent in v_def) = 0 then
      raise exception 'activate_idempotent_return_mismatch' using errcode = 'P0001';
    end if;
    v_def := replace(v_def, v_old_idempotent, v_new_idempotent);

    if position(v_old_success_tail in v_def) = 0 then
      raise exception 'activate_success_tail_mismatch' using errcode = 'P0001';
    end if;
    v_def := replace(v_def, v_old_success_tail, v_new_success_tail);
  end if;

  if position('_sp_canonical_auth_user_id' in v_def) = 0 then
    raise exception 'activate_identity_canonicalization_lost' using errcode = 'P0001';
  end if;

  execute v_def;
end
$activate_patch$;

do $admin_assign_patch$
declare
  v_oid oid;
  v_def text;
  v_old_lookup text := $old$
    and kind = 'tenant_commercial'
    and program_key = 'tenant_sales_partner_program'
  limit 1;
$old$;
  v_new_lookup text := $new$
    and kind = 'tenant_commercial'
    and program_key in ('tenant_commercial', 'tenant_sales_partner_program')
  order by created_at asc
  limit 1;
$new$;
begin
  select p.oid into v_oid
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'admin_assign_sales_partner_commercial_license'
  order by p.oid
  limit 1;

  v_def := pg_get_functiondef(v_oid);
  if position(v_old_lookup in v_def) = 0 then
    raise exception 'admin_assign_lookup_block_mismatch' using errcode = 'P0001';
  end if;
  v_def := replace(v_def, v_old_lookup, v_new_lookup);
  execute v_def;
end
$admin_assign_patch$;

-- One-shot projection for already-operational commercial programs.
-- Does not create licenses, programs, payments, or free grants.
-- Does not rewrite program_key, capacity, products, or terms.
select public.ensure_sales_partner_commercial_module_projection(p.owner_tenant_id)
from public.sales_partner_programs p
join public.sales_partner_program_licenses l on l.id = p.license_id
where p.kind = 'tenant_commercial'
  and p.program_key in ('tenant_commercial', 'tenant_sales_partner_program')
  and p.active is true
  and l.status in ('active', 'grace_period')
  and (l.expires_at is null or l.expires_at > now());

commit;

select 'PREPARED_ONLY_sales_partner_commercial_module_projection_dual_program_key_v1' as candidate_status;
