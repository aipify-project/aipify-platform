-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_EXACT_OWNER_YES
-- Token: YES_STAGING_DOC_FIXTURE_OWNER_AUTH_EMAIL_OTP_V2
-- Environment: Staging Core ONLY — auedugihkduoaikfusqe
-- Forbidden: Production qbcqoixhrvhnuwphefvw · new auth users · password changes ·
--            membership/product/rate/terms mutation
-- Purpose: Point the existing authorized Staging merchant APP Owner at the
--          owner-supplied deliverable mailbox so ordinary OTP login can start.
-- Preserves user ID, organization, owner membership, products and terms.

do $$
declare
  v_user_id uuid := '16649acd-2e18-49b8-965d-1cb10c54f6a3';
  v_org_id uuid := '063c4962-5c3e-4137-88c4-cc304004a436';
  v_email text := 'demo@aipify.ai';
begin
  if not exists (
    select 1 from auth.users u
     where u.id = v_user_id
       and u.email_confirmed_at is not null
  ) then
    raise exception 'FIXTURE_OWNER_AUTH_USER_MISSING' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.users pu
     where pu.id = v_user_id
       and pu.auth_user_id = v_user_id
       and pu.role = 'owner'
       and pu.account_status = 'active'
  ) then
    raise exception 'FIXTURE_OWNER_APP_USER_MISSING' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.organization_users ou
     where ou.user_id = v_user_id
       and ou.organization_id = v_org_id
       and ou.role = 'owner'
       and ou.status = 'active'
  ) then
    raise exception 'FIXTURE_OWNER_MEMBERSHIP_MISSING' using errcode = 'P0001';
  end if;

  if (
    select count(*) from auth.identities i
     where i.user_id = v_user_id
       and i.provider = 'email'
       and i.provider_id = v_user_id::text
  ) <> 1 then
    raise exception 'FIXTURE_OWNER_EMAIL_IDENTITY_MISSING' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from auth.users u
     where lower(u.email) = v_email
       and u.id <> v_user_id
  ) then
    raise exception 'TARGET_EMAIL_AUTH_USER_TAKEN' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from auth.identities i
     where lower(i.email) = v_email
       and i.user_id <> v_user_id
  ) then
    raise exception 'TARGET_EMAIL_IDENTITY_TAKEN' using errcode = 'P0001';
  end if;

  update auth.users u
     set email = v_email,
         email_confirmed_at = coalesce(u.email_confirmed_at, now()),
         updated_at = now()
   where u.id = v_user_id
     and lower(u.email) is distinct from v_email;

  update auth.identities i
     set identity_data = coalesce(i.identity_data, '{}'::jsonb)
           || jsonb_build_object(
                'sub', v_user_id::text,
                'email', v_email,
                'email_verified', true
              ),
         updated_at = now()
   where i.user_id = v_user_id
     and i.provider = 'email'
     and i.provider_id = v_user_id::text;
end $$;

select jsonb_build_object(
  'project_expectation', 'auedugihkduoaikfusqe',
  'fixture_email_is_target', (
    select lower(email) = 'demo@aipify.ai'
      from auth.users
     where id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
  ),
  'fixture_email_confirmed', (
    select email_confirmed_at is not null
      from auth.users
     where id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
  ),
  'identity_email_matches_user', (
    select i.email = u.email
      from auth.identities i
      join auth.users u on u.id = i.user_id
     where i.user_id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
       and i.provider = 'email'
  ),
  'target_email_auth_users', (
    select count(*) from auth.users where lower(email) = 'demo@aipify.ai'
  ),
  'membership_role', (
    select role from public.organization_users
     where user_id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
       and organization_id = '063c4962-5c3e-4137-88c4-cc304004a436'
  ),
  'published_products', (
    select count(*) from public.sales_partner_merchant_products
     where owner_tenant_id = '063c4962-5c3e-4137-88c4-cc304004a436'
       and publication_status = 'published'
  ),
  'terms_published_version', (
    select current_published_version_number
      from public.sales_partner_seller_commission_terms_documents
     where organization_id = '063c4962-5c3e-4137-88c4-cc304004a436'
     limit 1
  )
) as email_postcheck;
