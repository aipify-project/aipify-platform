-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_EXACT_OWNER_YES (rollback of Staging internal identity V1.1)
-- Token: YES_STAGING_AIPIFY_GROUP_INTERNAL_IDENTITY_V1_1_AUEDUGIH (same pack; use only when owner requests rollback)
-- Environment: Staging Core ONLY — auedugihkduoaikfusqe
-- Forbidden: Production · deleting unrelated customers/installs · UnoNight rows
-- Recovery model: soft-revoke install + delete only the deterministic Staging identity rows created by V1.
-- Never DELETE platform company. Never touch customer fixture installs (11111111-… / 33333333-…).

do $$
declare
  v_platform_company_id uuid := '2d77cb52-2f26-413d-846f-633a0a83d3b0';
  v_customer_id uuid := 'a0f1ce00-5a6e-4a11-9c01-1de071f1ca7e';
  v_install_id uuid := 'a0f1ce00-1157-4a11-9011-1de071f10001';
  v_subscription_id uuid := 'a0f1ce00-5b65-4a11-9011-1de071f10002';
begin
  -- Soft-revoke then remove only the deterministic internal install
  update public.installations i
  set
    status = 'revoked',
    revoked_at = coalesce(i.revoked_at, now())
  where i.id = v_install_id
    and i.company_id = v_platform_company_id
    and i.customer_id = v_customer_id;

  delete from public.installations i
  where i.id = v_install_id
    and i.company_id = v_platform_company_id
    and i.customer_id = v_customer_id;

  delete from public.subscriptions s
  where s.id = v_subscription_id
    and s.customer_id = v_customer_id
    and s.provider = 'aipify_internal_non_billable';

  -- Organization id equals customer id via MTA sync
  delete from public.organizations o
  where o.id = v_customer_id
    and lower(o.slug) = 'aipify-group';

  delete from public.customers c
  where c.id = v_customer_id
    and c.company_id = v_platform_company_id
    and lower(coalesce(c.slug, '')) = 'aipify-group'
    and coalesce(c.organization_number, '') = 'INT-AIPIFY-GROUP-AS-INTERNAL';

  raise notice 'AIPIFY_INTERNAL_IDENTITY_STAGING_ROLLBACK_OK';
end;
$$;
