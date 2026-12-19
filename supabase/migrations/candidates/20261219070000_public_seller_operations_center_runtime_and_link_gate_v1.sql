-- AIPIFY_AGENT_3_PUBLIC_SELLER_OPERATIONS_CENTER_RUNTIME_AND_LINK_GATE_V1
-- Ordinary registration can persist, but Production operations center calls
-- missing _gpo456_access/_gpo456_seed. Public partner links also resolve before
-- certification. This candidate restores the missing helpers without fake seed
-- data and keeps sales links closed until partner_status is certified.
-- Do NOT apply without exact owner YES. Nondestructive.

create or replace function public._gpo456_access()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return public._gp456_access();
end;
$$;

create or replace function public._gpo456_seed(p_profile_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Intentionally empty: never insert demo leads, commissions, or fabricated metrics.
  perform p_profile_id;
end;
$$;

revoke all on function public._gpo456_access() from public, anon;
revoke all on function public._gpo456_seed(uuid) from public, anon;
grant execute on function public._gpo456_access() to authenticated;
grant execute on function public._gpo456_seed(uuid) to authenticated;

create or replace function public.resolve_growth_partner_public_link(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_row record;
  v_status text;
begin
  select * into v_row from public._gp455a_resolve_slug(p_slug) limit 1;
  if v_row.profile_id is null then
    return jsonb_build_object('found', false, 'error', 'Partner link not found');
  end if;
  if v_row.link_status <> 'active' then
    return jsonb_build_object('found', false, 'error', 'Partner link disabled');
  end if;

  select partner_status into v_status
  from public.growth_partner_app_profiles
  where id = v_row.profile_id;

  if coalesce(v_status, '') <> 'certified' then
    return jsonb_build_object('found', false, 'error', 'Partner link not found');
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
