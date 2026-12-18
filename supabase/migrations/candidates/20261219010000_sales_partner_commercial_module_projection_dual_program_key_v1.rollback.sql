-- ROLLBACK candidate for 20261219010000_sales_partner_commercial_module_projection_dual_program_key_v1
-- Restores the live helper/lookup key filter. Does not delete projected module rows.
-- Does not rename program keys. Separate YES required to disable/delete projected modules.

begin;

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

  if not exists (
    select 1
    from public.sales_partner_programs p
    join public.sales_partner_program_licenses l on l.id = p.license_id
    where p.owner_tenant_id = p_owner_tenant_id
      and p.kind = 'tenant_commercial'
      and p.program_key = 'tenant_sales_partner_program'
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

do $activate_rollback$
declare
  v_def text;
  v_new_lookup text := $new$
    and p.kind = 'tenant_commercial'
    and p.program_key in ('tenant_commercial', 'tenant_sales_partner_program')
  order by p.created_at asc
$new$;
  v_old_lookup text := $old$
    and p.kind = 'tenant_commercial'
    and p.program_key = 'tenant_sales_partner_program'
  order by l.created_at desc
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
begin
  v_def := pg_get_functiondef('public.activate_sales_partner_commercial_license_from_payment(uuid,text,text,text,uuid)'::regprocedure);
  if position(v_new_lookup in v_def) > 0 then
    v_def := replace(v_def, v_new_lookup, v_old_lookup);
  end if;
  if position(v_new_insert in v_def) > 0 then
    v_def := replace(v_def, v_new_insert, v_old_insert);
  end if;
  execute v_def;
end
$activate_rollback$;

do $admin_assign_rollback$
declare
  v_oid oid;
  v_def text;
  v_new_lookup text := $new$
    and kind = 'tenant_commercial'
    and program_key in ('tenant_commercial', 'tenant_sales_partner_program')
  order by created_at asc
  limit 1;
$new$;
  v_old_lookup text := $old$
    and kind = 'tenant_commercial'
    and program_key = 'tenant_sales_partner_program'
  limit 1;
$old$;
begin
  select p.oid into v_oid
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'admin_assign_sales_partner_commercial_license'
  order by p.oid
  limit 1;

  v_def := pg_get_functiondef(v_oid);
  if position(v_new_lookup in v_def) > 0 then
    v_def := replace(v_def, v_new_lookup, v_old_lookup);
    execute v_def;
  end if;
end
$admin_assign_rollback$;

commit;
