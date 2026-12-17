-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES (Production)
-- Token: YES_STAGING_CORE_TENANT_MODULE_ROW_ENABLED_RESPECT_EXPIRES_V1
-- Environment: Staging first — auedugihkduoaikfusqe
--
-- Defect: _core_tenant_module_row_enabled ignored expires_at, so expired
-- admin trials / dated licenses still returned true for APP nav and gates.
--
-- Fix: require expires_at is null OR expires_at > now().
-- Does not change auth/tenant resolution in is_tenant_module_enabled.
-- Zero customer data mutation.

begin;

create or replace function public._core_tenant_module_row_enabled(
  p_tenant_id uuid,
  p_module_key text
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $function$
declare
  v_row public.tenant_modules;
begin
  if p_tenant_id is null or coalesce(nullif(btrim(p_module_key), ''), '') = '' then
    return false;
  end if;

  select *
  into v_row
  from public.tenant_modules
  where tenant_id = p_tenant_id
    and module_key = p_module_key
  limit 1;

  if v_row.id is null then
    return false;
  end if;

  if not (
    v_row.licensed
    and v_row.enabled
    and v_row.status in ('enabled', 'trial', 'beta')
  ) then
    return false;
  end if;

  -- Effective window: open-ended (null) OR future expiry
  if v_row.expires_at is not null and v_row.expires_at <= now() then
    return false;
  end if;

  return true;
end;
$function$;

revoke all on function public._core_tenant_module_row_enabled(uuid, text)
  from public, anon, authenticated;

commit;
