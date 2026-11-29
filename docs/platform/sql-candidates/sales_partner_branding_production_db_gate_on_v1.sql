-- CANDIDATE / PRIVILEGED. Apply only with YES_AGENT4_V17_PRODUCTION_BRANDING_DB_GATE_ON.
-- Env: Production qbcqoixhrvhnuwphefvw only.
-- Preconditions verified: Staging writes_enabled=false; Production foundation
-- SHA256 f0f802f2354603cfb319f5b055b07c8bf754d937c909de5cbbc6a29681331624 applied;
-- no client setter; authenticated cannot update gate table.
-- This flips ONLY sales_partner_branding_write_gate.writes_enabled to true.
-- Does NOT flip SALES_PARTNER_BRANDING_WRITES_ACTIVATED (separate YES).
-- Does NOT seed branding rows. Does NOT DROP. Does NOT email.
-- ROLLBACK: update sales_partner_branding_write_gate set writes_enabled=false where gate_key='tenant_commercial';

begin;

update public.sales_partner_branding_write_gate
set writes_enabled = true,
    updated_at = now()
where gate_key = 'tenant_commercial'
  and writes_enabled = false;

do $$
begin
  if not exists (
    select 1
    from public.sales_partner_branding_write_gate g
    where g.gate_key = 'tenant_commercial'
      and g.writes_enabled = true
  ) then
    raise exception 'branding_db_gate_on_failed';
  end if;
end;
$$;

commit;
