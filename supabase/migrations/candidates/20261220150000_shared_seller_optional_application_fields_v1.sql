-- Candidate only. Do not apply without exact owner YES.
-- Additive optional seller application fields for Aipify public apply
-- and merchant recruitment. Legacy null remains valid. No backfill.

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

revoke all on function public.persist_own_public_seller_optional_application_fields(text, text, text, text, text, text) from public;
grant execute on function public.persist_own_public_seller_optional_application_fields(text, text, text, text, text, text) to authenticated;

create or replace function public.persist_public_merchant_seller_optional_application_fields(
  p_application_id uuid,
  p_idempotency_key text,
  p_applicant_email text,
  p_phone_number text,
  p_country text,
  p_address text,
  p_website text,
  p_sales_background text,
  p_gender text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gender text := nullif(lower(btrim(coalesce(p_gender, ''))), '');
  v_background text := nullif(btrim(coalesce(p_sales_background, '')), '');
  v_email text := lower(btrim(coalesce(p_applicant_email, '')));
begin
  if p_application_id is null or coalesce(p_idempotency_key, '') = '' or v_email = '' then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'validation');
  end if;
  if v_background is not null and char_length(v_background) > 2000 then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'sales_background_too_long');
  end if;
  if v_gender is not null and v_gender not in ('female', 'male', 'other', 'prefer_not_to_say') then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'gender_invalid');
  end if;

  update public.sales_partner_seller_applications
     set phone_number = nullif(btrim(coalesce(p_phone_number, '')), ''),
         country = nullif(btrim(coalesce(p_country, '')), ''),
         address = nullif(btrim(coalesce(p_address, '')), ''),
         website = nullif(btrim(coalesce(p_website, '')), ''),
         sales_background = v_background,
         gender = v_gender,
         updated_at = now()
   where id = p_application_id
     and idempotency_key = p_idempotency_key
     and lower(applicant_email) = v_email;

  if not found then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'application_missing');
  end if;

  return jsonb_build_object('ok', true, 'persisted', true);
end;
$$;

revoke all on function public.persist_public_merchant_seller_optional_application_fields(uuid, text, text, text, text, text, text, text, text) from public;
grant execute on function public.persist_public_merchant_seller_optional_application_fields(uuid, text, text, text, text, text, text, text, text) to anon, authenticated;
