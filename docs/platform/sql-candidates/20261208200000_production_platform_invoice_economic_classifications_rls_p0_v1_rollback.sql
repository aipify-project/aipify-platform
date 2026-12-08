-- ROLLBACK / recovery — Finance RLS P0 (nondestructive to classification data)
-- SQL_APPLY=NO until paired with owner rollback YES after forward apply.
-- Target: Production qbcqoixhrvhnuwphefvw
--
-- Restores pre-P0 privilege shape documented 2026-12-08 RO:
--   RLS disabled · authenticated SELECT/INSERT/UPDATE/DELETE/… · no policies
-- WARNING: that prior shape is insecure (Advisor ERROR). Prefer re-apply forward SQL.
-- Does NOT delete platform_invoice_economic_classifications rows.
-- Does NOT drop get_platform_finance_invoice_register.

begin;

do $$
begin
  if to_regclass('public.platform_invoice_economic_classifications') is null then
    raise exception 'platform_invoice_economic_classifications_missing';
  end if;
end $$;

drop policy if exists platform_invoice_economic_classifications_select_platform_admin
  on public.platform_invoice_economic_classifications;
drop policy if exists platform_invoice_economic_classifications_all_platform_admin
  on public.platform_invoice_economic_classifications;

alter table public.platform_invoice_economic_classifications disable row level security;

revoke all on table public.platform_invoice_economic_classifications
  from public, anon, authenticated, service_role;

-- Prior observed Production grant set (insecure — documented for recovery only).
grant select, insert, update, delete, truncate, references, trigger
  on table public.platform_invoice_economic_classifications
  to authenticated, service_role;

comment on table public.platform_invoice_economic_classifications is
  'Economic classification for Finance invoice register. Placeholders are not verified Stripe cash. (RLS P0 rolled back — insecure until re-hardened)';

commit;
