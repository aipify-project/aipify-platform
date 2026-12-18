-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_EXACT_OWNER_YES
-- Token: YES_STAGING_DOC_FIXTURE_OWNER_AUTH_IDENTITY_RESTORE_V1
-- Environment: Staging Core ONLY — auedugihkduoaikfusqe
-- Forbidden: Production qbcqoixhrvhnuwphefvw · new auth users · password changes ·
--            product/rate/terms mutation · Production merchant writes
-- Purpose: Restore the missing email Auth identity for the existing authorized
--          Staging merchant APP Owner so ordinary APP login can succeed.
-- Idempotent: no-op when the email identity and provider metadata already exist.

do $$
declare
  v_user_id uuid := '16649acd-2e18-49b8-965d-1cb10c54f6a3';
  v_org_id uuid := '063c4962-5c3e-4137-88c4-cc304004a436';
  v_email text;
  v_identity_count int;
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

  select u.email
    into v_email
    from auth.users u
   where u.id = v_user_id;

  select count(*)::int
    into v_identity_count
    from auth.identities i
   where i.user_id = v_user_id
     and i.provider = 'email';

  if v_identity_count = 0 then
    insert into auth.identities (
      id,
      provider_id,
      user_id,
      identity_data,
      provider,
      last_sign_in_at,
      created_at,
      updated_at
    ) values (
      gen_random_uuid(),
      v_user_id::text,
      v_user_id,
      jsonb_build_object(
        'sub', v_user_id::text,
        'email', v_email,
        'email_verified', true,
        'phone_verified', false
      ),
      'email',
      null,
      now(),
      now()
    );
  elsif v_identity_count > 1 then
    raise exception 'FIXTURE_OWNER_IDENTITY_AMBIGUOUS' using errcode = 'P0001';
  end if;

  update auth.users u
     set raw_app_meta_data =
           coalesce(u.raw_app_meta_data, '{}'::jsonb)
           || jsonb_build_object(
                'provider', 'email',
                'providers', jsonb_build_array('email')
              ),
         updated_at = now()
   where u.id = v_user_id
     and (
       u.raw_app_meta_data is null
       or u.raw_app_meta_data = '{}'::jsonb
       or coalesce(u.raw_app_meta_data->>'provider', '') <> 'email'
       or not (coalesce(u.raw_app_meta_data->'providers', '[]'::jsonb) ? 'email')
     );
end $$;

select jsonb_build_object(
  'project_expectation', 'auedugihkduoaikfusqe',
  'fixture_owner_identity_count', (
    select count(*) from auth.identities
     where user_id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
       and provider = 'email'
  ),
  'fixture_owner_email_provider', (
    select coalesce(raw_app_meta_data->'providers', '[]'::jsonb) ? 'email'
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
) as restore_postcheck;
