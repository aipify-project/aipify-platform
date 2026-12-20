-- Candidate only. Do not apply without exact owner YES.
-- Additive optional seller application fields for Aipify public apply
-- and merchant recruitment. Legacy null remains valid. No backfill.
-- Merchant writes bind application, tenant, program, and published landing.

do $preflight$
begin
  if to_regclass('public.growth_partner_app_profiles') is null then
    raise exception 'dependency_missing_growth_partner_app_profiles' using errcode = 'P0001';
  end if;
  if to_regclass('public.sales_partner_seller_applications') is null then
    raise exception 'dependency_missing_sales_partner_seller_applications' using errcode = 'P0001';
  end if;
  if to_regclass('public.sales_partner_recruitment_landings') is null then
    raise exception 'dependency_missing_sales_partner_recruitment_landings' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_branding_resolve_organization()') is null then
    raise exception 'dependency_missing__sp_branding_resolve_organization' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_branding_assert_write_actor(uuid)') is null then
    raise exception 'dependency_missing__sp_branding_assert_write_actor' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_merchant_resolve_tenant_commercial_program(uuid)') is null then
    raise exception 'dependency_missing__sp_merchant_resolve_tenant_commercial_program' using errcode = 'P0001';
  end if;
end
$preflight$;

alter table public.sales_partner_seller_applications
  add column if not exists phone_number text,
  add column if not exists country text,
  add column if not exists address text,
  add column if not exists website text,
  add column if not exists sales_background text,
  add column if not exists gender text;

alter table public.sales_partner_seller_applications
  drop constraint if exists sales_partner_seller_applications_gender_chk;

alter table public.sales_partner_seller_applications
  add constraint sales_partner_seller_applications_gender_chk
  check (
    gender is null
    or gender in ('female', 'male', 'other', 'prefer_not_to_say')
  );

alter table public.sales_partner_seller_applications
  drop constraint if exists sales_partner_seller_applications_sales_background_len_chk;

alter table public.sales_partner_seller_applications
  add constraint sales_partner_seller_applications_sales_background_len_chk
  check (sales_background is null or char_length(sales_background) <= 2000);

create or replace function public.persist_own_public_seller_optional_application_fields(
  p_sales_background text,
  p_gender text,
  p_website text,
  p_market text,
  p_professional_role text,
  p_preferred_locale text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_auth uuid := auth.uid();
  v_gender text := nullif(lower(btrim(coalesce(p_gender, ''))), '');
  v_background text := nullif(btrim(coalesce(p_sales_background, '')), '');
begin
  if v_auth is null then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'auth_required');
  end if;
  if v_background is not null and char_length(v_background) > 2000 then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'sales_background_too_long');
  end if;
  if v_gender is not null and v_gender not in ('female', 'male', 'other', 'prefer_not_to_say') then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'gender_invalid');
  end if;

  update public.growth_partner_app_profiles
     set profile_metadata = coalesce(profile_metadata, '{}'::jsonb)
       || jsonb_strip_nulls(jsonb_build_object(
            'sales_background', v_background,
            'experience', v_background,
            'gender', v_gender,
            'website', nullif(btrim(coalesce(p_website, '')), ''),
            'market', nullif(btrim(coalesce(p_market, '')), ''),
            'professional_role', nullif(btrim(coalesce(p_professional_role, '')), ''),
            'preferred_locale', nullif(lower(btrim(coalesce(p_preferred_locale, ''))), '')
          )),
         updated_at = now()
   where auth_user_id = v_auth;

  if not found then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'application_missing');
  end if;

  return jsonb_build_object('ok', true, 'persisted', true);
end;
$$;

revoke all on function public.persist_own_public_seller_optional_application_fields(text, text, text, text, text, text) from public, anon;
grant execute on function public.persist_own_public_seller_optional_application_fields(text, text, text, text, text, text) to authenticated;

drop function if exists public.persist_public_merchant_seller_optional_application_fields(uuid, text, text, text, text, text, text, text, text);

create or replace function public.persist_public_merchant_seller_optional_application_fields(
  p_application_id uuid,
  p_idempotency_key text,
  p_applicant_email text,
  p_phone_number text,
  p_country text,
  p_address text,
  p_website text,
  p_sales_background text,
  p_gender text,
  p_slug text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gender text := nullif(lower(btrim(coalesce(p_gender, ''))), '');
  v_background text := nullif(btrim(coalesce(p_sales_background, '')), '');
  v_email text := lower(btrim(coalesce(p_applicant_email, '')));
  v_slug text := lower(btrim(coalesce(p_slug, '')));
begin
  if p_application_id is null or coalesce(p_idempotency_key, '') = '' or v_email = '' or v_slug = '' then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'validation');
  end if;
  if v_background is not null and char_length(v_background) > 2000 then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'sales_background_too_long');
  end if;
  if v_gender is not null and v_gender not in ('female', 'male', 'other', 'prefer_not_to_say') then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'gender_invalid');
  end if;

  update public.sales_partner_seller_applications a
     set phone_number = nullif(btrim(coalesce(p_phone_number, '')), ''),
         country = nullif(btrim(coalesce(p_country, '')), ''),
         address = nullif(btrim(coalesce(p_address, '')), ''),
         website = nullif(btrim(coalesce(p_website, '')), ''),
         sales_background = v_background,
         gender = v_gender,
         updated_at = now()
   where a.id = p_application_id
     and a.idempotency_key = p_idempotency_key
     and lower(a.applicant_email) = v_email
     and a.status = 'pending'
     and a.owner_tenant_id is not null
     and a.program_id is not null
     and a.recruitment_landing_id is not null
     and exists (
       select 1
       from public.sales_partner_recruitment_landings l
       where l.id = a.recruitment_landing_id
         and l.owner_tenant_id = a.owner_tenant_id
         and l.program_id = a.program_id
         and l.slug = v_slug
         and l.status = 'published'
     );

  if not found then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'application_missing');
  end if;

  return jsonb_build_object('ok', true, 'persisted', true);
end;
$$;

revoke all on function public.persist_public_merchant_seller_optional_application_fields(uuid, text, text, text, text, text, text, text, text, text) from public;
grant execute on function public.persist_public_merchant_seller_optional_application_fields(uuid, text, text, text, text, text, text, text, text, text) to anon, authenticated;

create or replace function public.get_own_tenant_sales_partner_seller_application_detail(
  p_application_id uuid
) returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_program uuid;
  v_row public.sales_partner_seller_applications%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if p_application_id is null then
    return jsonb_build_object('ok', false, 'reason', 'validation');
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  select * into v_row
  from public.sales_partner_seller_applications a
  where a.id = p_application_id
    and a.owner_tenant_id = v_org
    and a.program_id = v_program;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  return jsonb_build_object(
    'ok', true,
    'application', jsonb_build_object(
      'id', v_row.id,
      'applicant_email', v_row.applicant_email,
      'full_name', v_row.full_name,
      'company_name', v_row.company_name,
      'status', v_row.status,
      'created_at', v_row.created_at,
      'phone_number', v_row.phone_number,
      'country', v_row.country,
      'address', v_row.address,
      'website', v_row.website,
      'sales_background', v_row.sales_background,
      'gender', v_row.gender,
      'owner_tenant_id', v_row.owner_tenant_id,
      'program_id', v_row.program_id
    )
  );
end;
$$;

revoke all on function public.get_own_tenant_sales_partner_seller_application_detail(uuid) from public, anon;
grant execute on function public.get_own_tenant_sales_partner_seller_application_detail(uuid) to authenticated;
