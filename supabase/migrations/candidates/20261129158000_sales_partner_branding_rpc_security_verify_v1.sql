-- CANDIDATE ONLY. Do not apply without YES_AGENT4_V15_STAGING_BRANDING_RPC_SECURITY.
-- Env: Staging auedugihkduoaikfusqe only.
-- ORDER: after customers identity, customer_number, and tenant_modules helpers.
-- Does NOT reapply 20261129153000 branding write-gate repair.
-- Does NOT enable writes. Does NOT DROP. Does NOT seed.
--
-- Verifies branding RPC security after tenant_modules exists:
--   - write_gate present and writes_enabled = false
--   - upsert contains branding_writer_not_activated
--   - assert uses is_tenant_module_enabled for sales_partner_commercial
--   - no client-callable gate setter
-- Fails closed if insecure. No-op DDL when already secure.

begin;

do $verify$
declare
  v_upsert text;
  v_assert text;
begin
  if to_regclass('public.sales_partner_branding_write_gate') is null then
    raise exception 'branding_write_gate_missing';
  end if;

  if not exists (
    select 1 from public.sales_partner_branding_write_gate g
    where g.gate_key = 'tenant_commercial' and g.writes_enabled = false
  ) then
    raise exception 'branding_write_gate_not_fail_closed';
  end if;

  if to_regprocedure('public.is_tenant_module_enabled(uuid, text)') is null then
    raise exception 'is_tenant_module_enabled_missing_apply_tenant_modules_first';
  end if;

  if to_regprocedure(
    'public.upsert_sales_partner_program_branding(text,text,text,text,text,text,text,text,text,text,text,text,boolean,text,text,jsonb,text[],text,text)'
  ) is null then
    raise exception 'branding_upsert_missing';
  end if;

  v_upsert := pg_get_functiondef(
    'public.upsert_sales_partner_program_branding(text,text,text,text,text,text,text,text,text,text,text,text,boolean,text,text,jsonb,text[],text,text)'::regprocedure
  );
  if position('branding_writer_not_activated' in v_upsert) = 0 then
    raise exception 'branding_upsert_missing_write_gate';
  end if;
  if position('_sp_branding_assert_write_actor' in v_upsert) = 0 then
    raise exception 'branding_upsert_missing_assert';
  end if;

  if to_regprocedure('public._sp_branding_assert_write_actor(uuid)') is null then
    raise exception 'branding_assert_missing';
  end if;

  v_assert := pg_get_functiondef('public._sp_branding_assert_write_actor(uuid)'::regprocedure);
  if position('is_tenant_module_enabled' in v_assert) = 0 then
    raise exception 'branding_assert_missing_module_gate';
  end if;
  if position('sales_partner_commercial' in v_assert) = 0 then
    raise exception 'branding_assert_missing_commercial_module_key';
  end if;

  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'set_sales_partner_branding_write_gate'
  ) then
    raise exception 'client_gate_setter_forbidden';
  end if;
end;
$verify$;

commit;
