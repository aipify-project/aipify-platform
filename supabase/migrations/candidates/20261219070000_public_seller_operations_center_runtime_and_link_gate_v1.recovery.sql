-- Recovery restores the previous public link resolver. Helpers may remain;
-- dropping them would break operations center again if the live function still calls them.

create or replace function public.resolve_growth_partner_public_link(p_slug text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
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
end; $$;

grant execute on function public.resolve_growth_partner_public_link(text) to anon, authenticated;
