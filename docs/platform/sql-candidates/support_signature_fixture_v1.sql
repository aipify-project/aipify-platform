-- PREPARED ONLY. Not authorized by the V12 Staging order.
-- Token: YES_STAGING_SUPPORT_SIGNATURE_FIXTURE
-- env: staging auedugihkduoaikfusqe
-- Actor: existing synthetic platform admin 1735d241-630f-4499-a89a-47e72852f766
-- Inserts one active signature version, then the retest must deactivate it.
-- Does not delete history. No email send. No Production.
-- Cleanup: set is_active false on the inserted id and restore the previous active row if one existed.
-- Staging had zero rows at V12 preflight, so cleanup is is_active=false on the inserted id.

begin;

insert into public.platform_support_signatures (
  version, display_name, agent_name_default, agent_title_default,
  company_name, website_url, support_email, phone, address_line,
  logo_url, include_logo, is_active, created_by
)
select
  coalesce((select max(version) from public.platform_support_signatures), 0) + 1,
  'STAGING E2E Signature',
  'STAGING E2E Agent',
  'Support',
  'Aipify Group AS',
  'https://aipify.ai',
  'support@aipify.ai',
  '',
  '',
  'https://aipify.ai/website-kompis/design-v1/brand/aipify-logo-light.png',
  false,
  true,
  '1735d241-630f-4499-a89a-47e72852f766'
where not exists (
  select 1 from public.platform_support_signatures where is_active = true
);

select 'PREPARED_ONLY_support_signature_fixture_v1' as draft_marker;

commit;
