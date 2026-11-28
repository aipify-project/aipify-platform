-- PREPARED_ONLY — do not apply until exact owner YES naming this file + SHA + environment.
-- AIPIFY — Sales Partner commercial RPC EXECUTE grants V1
--
-- PURPOSE
--   Grant EXECUTE on commercial Sales Partner RPCs to service_role ONLY.
--   Enables server-side Core reads/writes under the existing security-definer RPCs
--   without opening anon/authenticated.
--
-- EFFECTS (when applied)
--   + GRANT EXECUTE ON FUNCTION public.assert_sales_partner_seller_capacity(uuid) TO service_role
--   + GRANT EXECUTE ON FUNCTION public.activate_sales_partner_seller_seat(uuid, uuid, text) TO service_role
--   + GRANT EXECUTE ON FUNCTION public.get_sales_partner_program_license_snapshot(uuid) TO service_role
--     (only if the snapshot RPC exists in that environment)
--
-- NON-EFFECTS
--   Does NOT grant EXECUTE to anon, authenticated, or PUBLIC
--   Does NOT create RPCs / tables / seeds
--   Does NOT enable Stripe, checkout, purchase CTA, or payout
--   Does NOT apply Production snapshot SQL (separate YES)
--
-- DEPENDS ON
--   sales_partner_commercial_license_foundation_v1 (capacity/activate RPCs)
--   sales_partner_license_snapshot_read_v1 (snapshot RPC) — Staging applied; Production separate
--
-- OWNER GATES
--   1) Exact YES naming path + SHA + project ref
--   2) Separate YES per environment (Staging then Production)
--   APPLY_BLOCKED_UNTIL_OWNER_YES

begin;

-- Capacity / activate (foundation)
grant execute on function public.assert_sales_partner_seller_capacity(uuid) to service_role;
grant execute on function public.activate_sales_partner_seller_seat(uuid, uuid, text) to service_role;

-- Snapshot read (no-op error if missing — apply only where RPC exists)
do $$
begin
  if to_regprocedure('public.get_sales_partner_program_license_snapshot(uuid)') is not null then
    execute 'grant execute on function public.get_sales_partner_program_license_snapshot(uuid) to service_role';
  end if;
end $$;

-- Defense in depth: keep end-user roles closed
revoke all on function public.assert_sales_partner_seller_capacity(uuid) from public, anon, authenticated;
revoke all on function public.activate_sales_partner_seller_seat(uuid, uuid, text) from public, anon, authenticated;
do $$
begin
  if to_regprocedure('public.get_sales_partner_program_license_snapshot(uuid)') is not null then
    execute 'revoke all on function public.get_sales_partner_program_license_snapshot(uuid) from public, anon, authenticated';
  end if;
end $$;

commit;

select 'PREPARED_ONLY_sales_partner_commercial_rpc_execute_grants_v1' as candidate_status;
