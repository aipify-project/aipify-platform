-- CANDIDATE ONLY — DO NOT APPLY without exact owner YES_G.
-- AIPIFY_PAYMENT_LICENSE_OWNER_QA_CLOSURE_V2 — permanent Core fix
-- Separates agreement duration (billing_cycle / lifetime) from product package capacity.
-- Apply-side effects on existing customer rows: 0 (additive schema + function rewrite only).
-- Production project: qbcqoixhrvhnuwphefvw — untouched until YES.
-- Staging project: auedugihkduoaikfusqe — apply only after YES_G Staging approval.

-- ---------------------------------------------------------------------------
-- 1) Persisted product package identity (separate from plan_key/lifetime)
-- ---------------------------------------------------------------------------
alter table public.subscriptions
  add column if not exists product_package_key text;

alter table public.subscriptions
  drop constraint if exists subscriptions_product_package_key_check;

alter table public.subscriptions
  add constraint subscriptions_product_package_key_check
  check (
    product_package_key is null
    or product_package_key in ('starter', 'growth', 'business', 'enterprise')
  );

comment on column public.subscriptions.product_package_key is
  'Authoritative APP capacity package (starter|growth|business|enterprise). Independent of billing_cycle/lifetime duration. Null = legacy/ambiguous — fail closed on new capacity writes.';

-- ---------------------------------------------------------------------------
-- 2) Capacity resolver — never treat lifetime plan null as unlimited package
-- ---------------------------------------------------------------------------
create or replace function public._resolve_product_package_capacity(p_package_key text)
returns table (
  package_key text,
  max_users integer,
  max_installations integer,
  max_domains integer,
  is_custom boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_key text := lower(nullif(btrim(coalesce(p_package_key, '')), ''));
  v_plan public.plans%rowtype;
begin
  if v_key is null or v_key = 'lifetime' then
    raise exception 'product_package_required';
  end if;
  if v_key not in ('starter', 'growth', 'business', 'enterprise') then
    raise exception 'product_package_invalid';
  end if;

  select * into v_plan from public.plans where plan_key = v_key limit 1;
  if v_plan.id is null then
    raise exception 'product_package_plan_missing';
  end if;

  -- enterprise null ceilings = custom; callers must pass explicit custom max or fail closed
  return query
  select
    v_key,
    v_plan.max_users,
    v_plan.max_installations,
    v_plan.max_domains,
    (v_key = 'enterprise' and v_plan.max_users is null) as is_custom;
end;
$$;

revoke all on function public._resolve_product_package_capacity(text) from public, anon, authenticated;
grant execute on function public._resolve_product_package_capacity(text) to service_role;

-- ---------------------------------------------------------------------------
-- 3) Rewrite commercial plan assign — stop coalesce(null, prior max)
-- ---------------------------------------------------------------------------
-- Full function body must be re-applied from repo migration 202619341… with these rules:
--   * p_product_package_key text required when billing_cycle/plan is lifetime OR when
--     changing capacity package.
--   * max_* ALWAYS set from _resolve_product_package_capacity (never coalesce with prior).
--   * enterprise custom requires explicit p_max_users/p_max_installations/p_max_domains.
--   * Sales Partner / domain pool RPCs untouched.
--   * Idempotency key behaviour preserved.
--
-- NOTE: This candidate documents the required delta. The complete CREATE OR REPLACE
-- for set_platform_portal_customer_commercial_plan must be expanded in the YES_G
-- apply pack with the full current Production function text + edits (avoid partial DROP).

-- Guard comment for reviewers:
-- LIVE Production function still has:
--   max_users = coalesce(v_plan.max_users, s.max_users)
-- Confirmed RO 2026-12-05 via pg_get_functiondef.

-- ---------------------------------------------------------------------------
-- 4) Grants / security
-- ---------------------------------------------------------------------------
-- No new grants to anon/authenticated beyond existing set_platform_portal_* surface.
-- New helper is service_role only.

-- ---------------------------------------------------------------------------
-- 5) Rollback (nondestructive)
-- ---------------------------------------------------------------------------
-- alter table public.subscriptions drop column if exists product_package_key;
-- drop function if exists public._resolve_product_package_capacity(text);
-- restore prior set_platform_portal_customer_commercial_plan from migration 202619341…
