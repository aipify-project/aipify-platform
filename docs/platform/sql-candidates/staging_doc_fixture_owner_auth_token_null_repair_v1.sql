-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_EXACT_OWNER_YES
-- Token: YES_STAGING_DOC_FIXTURE_OWNER_AUTH_TOKEN_NULL_REPAIR_V1
-- Environment: Staging Core ONLY — auedugihkduoaikfusqe
-- Forbidden: Production qbcqoixhrvhnuwphefvw · new auth users · password changes ·
--            membership/product/rate/terms mutation · repairing unrelated Auth users
-- Purpose: Convert GoTrue-incompatible NULL token columns to empty strings on the
--          existing authorized Staging merchant APP Owner so ordinary Auth can load
--          the user after the approved identity restore.
-- Idempotent: no-op when the four token columns are already non-NULL.

do $$
declare
  v_user_id uuid := '16649acd-2e18-49b8-965d-1cb10c54f6a3';
  v_org_id uuid := '063c4962-5c3e-4137-88c4-cc304004a436';
begin
  if not exists (
    select 1
      from auth.users u
     where u.id = v_user_id
       and u.email is not null
       and u.email_confirmed_at is not null
  ) then
    raise exception 'FIXTURE_OWNER_AUTH_USER_MISSING' using errcode = 'P0001';
  end if;

  if not exists (
    select 1
      from public.users pu
     where pu.id = v_user_id
       and pu.auth_user_id = v_user_id
       and pu.role = 'owner'
       and pu.account_status = 'active'
  ) then
    raise exception 'FIXTURE_OWNER_APP_USER_MISSING' using errcode = 'P0001';
  end if;

  if not exists (
    select 1
      from public.organization_users ou
     where ou.user_id = v_user_id
       and ou.organization_id = v_org_id
       and ou.role = 'owner'
       and ou.status = 'active'
  ) then
    raise exception 'FIXTURE_OWNER_MEMBERSHIP_MISSING' using errcode = 'P0001';
  end if;

  if (
    select count(*)
      from auth.identities i
     where i.user_id = v_user_id
       and i.provider = 'email'
       and i.provider_id = v_user_id::text
  ) <> 1 then
    raise exception 'FIXTURE_OWNER_EMAIL_IDENTITY_MISSING' using errcode = 'P0001';
  end if;

  update auth.users u
     set confirmation_token = coalesce(u.confirmation_token, ''),
         recovery_token = coalesce(u.recovery_token, ''),
         email_change = coalesce(u.email_change, ''),
         email_change_token_new = coalesce(u.email_change_token_new, ''),
         updated_at = now()
   where u.id = v_user_id
     and (
       u.confirmation_token is null
       or u.recovery_token is null
       or u.email_change is null
       or u.email_change_token_new is null
     );
end $$;

select jsonb_build_object(
  'project_expectation', 'auedugihkduoaikfusqe',
  'fixture_owner_identity_count', (
    select count(*) from auth.identities
     where user_id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
       and provider = 'email'
  ),
  'fixture_token_nulls', (
    select jsonb_build_object(
      'confirmation_token', confirmation_token is null,
      'recovery_token', recovery_token is null,
      'email_change', email_change is null,
      'email_change_token_new', email_change_token_new is null
    )
    from auth.users
    where id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
  ),
  'encrypted_password_present', (
    select encrypted_password is not null
      from auth.users
     where id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
  ),
  'fixture_published_products', (
    select count(*) from public.sales_partner_merchant_products
     where owner_tenant_id = '063c4962-5c3e-4137-88c4-cc304004a436'
       and publication_status = 'published'
  ),
  'fixture_terms_published_version', (
    select current_published_version_number
      from public.sales_partner_seller_commission_terms_documents
     where organization_id = '063c4962-5c3e-4137-88c4-cc304004a436'
     limit 1
  )
) as token_repair_postcheck;
