-- ROLLBACK / RECOVERY — admin_commercial_entitlement_registry_propagation_corrected_v1
-- Environment: Staging or Production only with explicit owner YES naming this file.
--
-- NONDESTRUCTIVE:
--   Does NOT delete admin_commercial_product_entitlements rows.
--   Does NOT delete admin_commercial_provision_audit rows.
--   Does NOT revoke tenant_modules licenses automatically.
--   Does NOT drop Design Pack site entitlement tables/rows.
--
-- Behaviour:
--   1) Refuse to shrink product_chk while any expanded-key ACTIVE rows exist.
--   2) Otherwise restore product_chk to the three primary keys.
--   3) Restore module_key mapper to the three primary keys.
--   4) Does not DROP writers — re-apply last known-good function bodies from
--      admin_provision_commercial_entitlement_v25_secure_design_failclosed_v2.sql
--      if a full function rollback is required (separate owner step).
--
-- Prefer leaving expanded writers in place and only rolling back unused Staging.
-- Never use this rollback to erase customer history.

begin;

do $guard$
declare
  v_expanded int := 0;
begin
  select count(*) into v_expanded
  from public.admin_commercial_product_entitlements e
  where e.status = 'active'
    and e.product_key in (
      'faq_space_pack',
      'product_space_pack',
      'aipify_storage',
      'aipify_booking',
      'aipify_rental',
      'kompis_bedrift_extra_employee'
    );

  if v_expanded > 0 then
    raise exception 'rollback_blocked_active_expanded_entitlements:%', v_expanded
      using hint = 'Revoke or expire expanded-key admin entitlements before shrinking product_chk. History rows may remain.';
  end if;
end;
$guard$;

alter table public.admin_commercial_product_entitlements
  drop constraint if exists admin_commercial_product_entitlements_product_chk;

alter table public.admin_commercial_product_entitlements
  add constraint admin_commercial_product_entitlements_product_chk
  check (
    product_key = any (
      array['kompis_web', 'website_kompis', 'kompis_bedrift']::text[]
    )
  );

create or replace function public._admin_commercial_module_key(p_product_key text)
returns text
language sql
immutable
as $function$
  select case lower(trim(coalesce(p_product_key, '')))
    when 'kompis_web' then 'website_kompis'
    when 'website_kompis' then 'website_kompis'
    when 'kompis_bedrift' then 'kompis_bedrift'
    else null
  end;
$function$;

-- Leave helper functions in place (harmless). Writers remain until explicitly
-- replaced by a known-good candidate under a separate owner YES.

select jsonb_build_object(
  'ok', true,
  'rollback', 'product_chk_and_module_key_restored_to_primary_three',
  'writers_unchanged', true,
  'data_deleted', false
) as rollback_result;

commit;
