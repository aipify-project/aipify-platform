-- Staging rollback for V4 decide writer and public link gate.
-- Restores the live Staging resolve body observed 19.12.2026
-- (partner_status must be certified). Drops only the new decide writer.
-- Does not delete applications, memberships, certificates, or customer rows.

drop function if exists public.decide_platform_public_seller_application(uuid, text, text, text);

create or replace function public.resolve_growth_partner_public_link(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_row record;
  v_partner_status text;
begin
  select * into v_row from public._gp455a_resolve_slug(p_slug) limit 1;
  if v_row.profile_id is null then
    return jsonb_build_object('found', false, 'error', 'Partner link not found');
  end if;
  select p.partner_status into v_partner_status
  from public.growth_partner_app_profiles p
  where p.id = v_row.profile_id;
  if v_partner_status is distinct from 'certified' then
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
