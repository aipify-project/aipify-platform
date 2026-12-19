-- PRODUCTION rollback for V4.1. Production has not applied V4.
-- Drops the decide writer, restores the ungated Production resolver observed
-- 19.12.2026, and restores the original partner_status check.
-- Do not use this file on Staging.
-- Does not delete applications, memberships, certificates, or customer rows.

drop function if exists public.decide_platform_public_seller_application(uuid, text, text, text);

alter table public.growth_partner_app_profiles
  drop constraint if exists growth_partner_app_profiles_partner_status_check;
alter table public.growth_partner_app_profiles
  add constraint growth_partner_app_profiles_partner_status_check
  check (partner_status in ('certification_required', 'certified', 'suspended', 'inactive'));

create or replace function public.resolve_growth_partner_public_link(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_row record;
begin
  select * into v_row from public._gp455a_resolve_slug(p_slug) limit 1;
  if v_row.profile_id is null then
    return jsonb_build_object('found', false, 'error', 'Partner link not found');
  end if;
  if v_row.link_status <> 'active' then
    return jsonb_build_object('found', false, 'error', 'Partner link disabled');
  end if;
  return jsonb_build_object(
    'found', true,
    'profile_id', v_row.profile_id,
    'partner_public_id', v_row.partner_public_id,
    'slug', v_row.slug,
    'partner_name', v_row.full_name,
    'partner_company', v_row.company_name,
    'partner_url', public._gp455a_build_partner_url(v_row.slug)
  );
end;
$$;

grant execute on function public.resolve_growth_partner_public_link(text) to anon, authenticated;
