-- Read-only orphan proof after leftover-priority cleanup.
-- Requires the batched mapped FK/non-FK orphan recheck to have completed.
-- Not a write. Run after finalize and orphan recheck, before dropping V5 state.

do $orphan_summary$
begin
  if to_regclass('public.aipify_unused_cleanup_v5_meta') is null
     or not exists (select 1 from public.aipify_unused_cleanup_v5_meta where orphan_rechecked) then
    raise exception 'GUARD FAIL: leftover orphan FK/non-FK recheck is incomplete';
  end if;

  if exists (select 1 from auth.users where id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae')
     or exists (select 1 from public.customers where id = '23406714-a07e-46df-a465-7e62c4134bfc')
     or exists (select 1 from public.organizations where id = '23406714-a07e-46df-a465-7e62c4134bfc')
     or exists (select 1 from public.companies where id = '77bdb851-a213-4b4a-9426-9fdfbe8c1321')
     or exists (select 1 from public.companies where id = '91c82947-3e29-4bd1-b9fb-78203e9eab9e')
     or exists (select 1 from public.users where id = 'b08f60f9-320b-42e3-aecc-42fc24a2c797')
     or exists (select 1 from public.growth_partner_app_profiles where id = '3c167b59-06ac-4435-87f9-91aa9db78903') then
    raise exception 'GUARD FAIL: leftover parent row still present at orphan check';
  end if;

  if not exists (select 1 from auth.users where id = '3ed275a4-37e5-4d28-973f-5fe93979326e')
     or not exists (select 1 from public.companies where id = '6f8b5dac-5ea4-4846-86c9-9eb3b20c4a86')
     or not exists (select 1 from public.users where id = 'aa609aba-673d-4f2d-89b9-8ce247966019') then
    raise exception 'GUARD FAIL: excluded new identity missing at orphan check';
  end if;
end;
$orphan_summary$;

select jsonb_build_object(
  'leftover_auth', (select count(*) from auth.users where id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'),
  'leftover_customer', (select count(*) from public.customers where id = '23406714-a07e-46df-a465-7e62c4134bfc'),
  'leftover_organization', (select count(*) from public.organizations where id = '23406714-a07e-46df-a465-7e62c4134bfc'),
  'leftover_company', (select count(*) from public.companies where id = '77bdb851-a213-4b4a-9426-9fdfbe8c1321'),
  'leftover_customer_company', (select count(*) from public.companies where id = '91c82947-3e29-4bd1-b9fb-78203e9eab9e'),
  'leftover_user', (select count(*) from public.users where id = 'b08f60f9-320b-42e3-aecc-42fc24a2c797'),
  'leftover_gp', (select count(*) from public.growth_partner_app_profiles where id = '3c167b59-06ac-4435-87f9-91aa9db78903'),
  'org_users', (select count(*) from public.organization_users where organization_id = '23406714-a07e-46df-a465-7e62c4134bfc'),
  'role_permissions', (select count(*) from public.organization_role_permissions where organization_id = '23406714-a07e-46df-a465-7e62c4134bfc'),
  'nav_personalization', (select count(*) from public.user_navigation_personalization where organization_id = '23406714-a07e-46df-a465-7e62c4134bfc' or user_id = 'b08f60f9-320b-42e3-aecc-42fc24a2c797'),
  'kompis_usage', (select count(*) from public.kompis_ai_usage_events where actor_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'),
  'gp_training', (select count(*) from public.growth_partner_training_progress where profile_id = '3c167b59-06ac-4435-87f9-91aa9db78903'),
  'gp_links', (select count(*) from public.growth_partner_tracking_links where profile_id = '3c167b59-06ac-4435-87f9-91aa9db78903'),
  'gp_link_audit', (select count(*) from public.growth_partner_link_audit where actor_auth_user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae' or profile_id = '3c167b59-06ac-4435-87f9-91aa9db78903'),
  'auth_sessions', (select count(*) from auth.sessions where user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'),
  'auth_identities', (select count(*) from auth.identities where user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'),
  'auth_refresh_tokens', (select count(*) from auth.refresh_tokens where user_id::text = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'),
  'preserved_customers', (select count(*) from public.customers where customer_number in ('AIP-000001','AIP-000002','AIP-000003') and status = 'active'),
  'unrelated_fixtures', (select count(*) from public.customers where customer_number in ('AIP-000043','AIP-000044','AIP-000045','AIP-000046','AIP-000047','AIP-E2E-ACADEMY-ISSUER','AIP-E2E-ACADEMY-SELLER')),
  'seller_relations', (select count(*) from public.csp_partner_profiles),
  'invoices', (select count(*) from public.invoices),
  'subscriptions', (select count(*) from public.subscriptions),
  'new_auth', (select count(*) from auth.users where id = '3ed275a4-37e5-4d28-973f-5fe93979326e'),
  'new_company', (select count(*) from public.companies where id = '6f8b5dac-5ea4-4846-86c9-9eb3b20c4a86'),
  'new_user', (select count(*) from public.users where id = 'aa609aba-673d-4f2d-89b9-8ce247966019'),
  'orphan_rechecked', (select orphan_rechecked from public.aipify_unused_cleanup_v5_meta),
  'session_replication_role', current_setting('session_replication_role')
) as orphan_check;
