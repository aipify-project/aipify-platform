-- AIPIFY FINANCE RLS P0 — platform_invoice_economic_classifications
-- Date: 2026-12-08
-- Feature owner: PLATFORM ADMIN
-- SQL_APPLY=NO until exact owner YES:
--   YES_PRODUCTION_PLATFORM_INVOICE_ECONOMIC_CLASSIFICATIONS_RLS_P0_V1_20261208
-- Target when authorized: Production qbcqoixhrvhnuwphefvw ONLY
-- Staging auedugihkduoaikfusqe: table absent (no-op / skip)
--
-- Security Advisor: rls_disabled_in_public on
--   public.platform_invoice_economic_classifications
--
-- Preflight evidence (Production RO, 2026-12-08):
--   relrowsecurity=false · policies=0 · row_count=1
--   authenticated held SELECT/INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER
--   anon/public: no grants (already revoked)
--
-- Access contract (preserve):
--   Read path: security definer RPC get_platform_finance_invoice_register(boolean)
--              gated by public.is_platform_admin()
--   App route: /api/platform/billing/finance-invoice-register → RPC only
--   No customer-tenant ownership column on this table (platform finance metadata)
--
-- This candidate:
--   1) ENABLE ROW LEVEL SECURITY (clears Advisor ERROR)
--   2) REVOKE all direct privileges from public/anon/authenticated
--   3) GRANT SELECT to service_role + authenticated (authenticated gated by RLS policy)
--   4) Explicit platform-admin SELECT policy via is_platform_admin() (no write policies)
--   5) Does NOT mutate classification rows, invoices, payment_events, or Stripe
--
-- STRIPE_WRITES=NO · DELETE=NO · FINANCIAL_MUTATIONS=NO · DROP TABLE=NO

begin;

do $$
begin
  if to_regclass('public.platform_invoice_economic_classifications') is null then
    raise exception 'platform_invoice_economic_classifications_missing';
  end if;
  if to_regprocedure('public.is_platform_admin()') is null then
    raise exception 'prerequisite_missing_is_platform_admin';
  end if;
  if to_regprocedure('public.get_platform_finance_invoice_register(boolean)') is null then
    raise exception 'prerequisite_missing_get_platform_finance_invoice_register';
  end if;
end $$;

alter table public.platform_invoice_economic_classifications enable row level security;

revoke all on table public.platform_invoice_economic_classifications
  from public, anon, authenticated;

grant select on table public.platform_invoice_economic_classifications
  to service_role;

-- Drop any prior policies (none expected) then create restrictive admin read policy.
drop policy if exists platform_invoice_economic_classifications_select_platform_admin
  on public.platform_invoice_economic_classifications;
drop policy if exists platform_invoice_economic_classifications_all_platform_admin
  on public.platform_invoice_economic_classifications;

-- Authenticated platform admins may SELECT via PostgREST only when is_platform_admin().
-- Writes remain closed at grant level (no INSERT/UPDATE/DELETE grants to authenticated).
create policy platform_invoice_economic_classifications_select_platform_admin
  on public.platform_invoice_economic_classifications
  for select
  to authenticated
  using (public.is_platform_admin());

-- Re-grant SELECT to authenticated solely so the policy can apply; without GRANT,
-- PostgREST cannot reach the table even for admins. RLS still denies non-admins.
grant select on table public.platform_invoice_economic_classifications
  to authenticated;

comment on table public.platform_invoice_economic_classifications is
  'Economic classification for Finance invoice register. RLS enabled; platform admin SELECT only; writes via privileged SQL/service_role. Placeholders are not verified Stripe cash.';

-- Preserve existing classification row for AIP-INV-000001 (must remain).
do $$
declare
  v_cls int;
begin
  select count(*) into v_cls
  from public.platform_invoice_economic_classifications
  where invoice_id = '5ddc5fbb-17ee-44c3-a881-1a8f8d5f8ccf'
    and record_class = 'manual_lifetime_placeholder';
  if v_cls < 1 then
    raise exception 'ABORT: expected placeholder classification row missing before/after RLS harden';
  end if;
end $$;

commit;
