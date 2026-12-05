-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_EXACT_OWNER_YES (Production rollback)
-- Token: YES_PRODUCTION_AIPIFY_GROUP_INTERNAL_IDENTITY_V1_QBCQOIX
-- Environment: Production qbcqoixhrvhnuwphefvw ONLY
-- Never delete AIP-000002 customer/org. Never touch UnoNight or AIP-000003.
-- Removes only deterministic internal subscription + internal install created by Production V1.

do $$
declare
  v_platform_company_id uuid := '2697c432-d03d-44f6-839c-66200fd20b55';
  v_customer_id uuid := '97a4bbcd-a223-47bd-9a3e-eadab02aaf1c';
  v_install_id uuid := 'b1f1ce00-1157-4b11-9011-1de071f10001';
  v_subscription_id uuid := 'b1f1ce00-5b65-4b11-9011-1de071f10002';
begin
  update public.installations i
  set status = 'revoked', revoked_at = coalesce(i.revoked_at, now()), updated_at = now()
  where i.id = v_install_id
    and i.company_id = v_platform_company_id
    and i.customer_id = v_customer_id
    and i.environment_type = 'internal';

  delete from public.installations i
  where i.id = v_install_id
    and i.company_id = v_platform_company_id
    and i.customer_id = v_customer_id
    and i.environment_type = 'internal';

  delete from public.subscriptions s
  where s.id = v_subscription_id
    and s.customer_id = v_customer_id
    and s.provider = 'aipify_internal_non_billable';

  raise notice 'AIPIFY_INTERNAL_IDENTITY_PRODUCTION_ROLLBACK_OK';
end;
$$;
