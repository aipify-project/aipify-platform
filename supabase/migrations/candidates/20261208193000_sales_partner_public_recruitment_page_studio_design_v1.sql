-- CANDIDATE ONLY — do not apply without exact owner YES.
-- Agent 2: expose sanitized Page Studio design on public recruitment read RPC.
-- Reads published_snapshot.locale_versions._studio.design only (never drafts).
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw
-- No table changes. Additive REPLACE of get_public_sales_partner_recruitment_landing.

begin;

create or replace function public.get_public_sales_partner_recruitment_landing(
  p_slug text
)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_slug text;
  v_row public.sales_partner_recruitment_landings%rowtype;
  v_snap jsonb;
  v_design jsonb;
  v_template text;
  v_hero_bg text;
  v_hero_text text;
  v_accent text;
  v_cta_bg text;
  v_cta_text text;
  v_logo_placement text;
  v_radius text;
begin
  v_slug := lower(trim(coalesce(p_slug, '')));
  if v_slug = '' or length(v_slug) > 80 or v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_slug');
  end if;

  select * into v_row
  from public.sales_partner_recruitment_landings r
  where r.slug = v_slug
    and r.status = 'published'
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  v_snap := coalesce(v_row.published_snapshot, '{}'::jsonb);
  v_design := coalesce(v_snap #> '{locale_versions,_studio,design}', '{}'::jsonb);

  v_template := lower(coalesce(nullif(trim(v_design->>'templateId'), ''), 'modern'));
  if v_template not in ('corporate', 'modern', 'luxury', 'nordic', 'commerce', 'creative') then
    v_template := 'modern';
  end if;

  v_hero_bg := lower(coalesce(nullif(trim(v_design->>'heroBackground'), ''), '#7252de'));
  if v_hero_bg !~ '^#[0-9a-f]{6}$' then
    v_hero_bg := '#7252de';
  end if;

  v_hero_text := lower(coalesce(nullif(trim(v_design->>'heroText'), ''), '#ffffff'));
  if v_hero_text !~ '^#[0-9a-f]{6}$' then
    v_hero_text := '#ffffff';
  end if;

  v_accent := lower(coalesce(nullif(trim(v_design->>'accentColor'), ''), '#c6b7f1'));
  if v_accent !~ '^#[0-9a-f]{6}$' then
    v_accent := '#c6b7f1';
  end if;

  v_cta_bg := lower(coalesce(nullif(trim(v_design->>'ctaBackground'), ''), '#7252de'));
  if v_cta_bg !~ '^#[0-9a-f]{6}$' then
    v_cta_bg := '#7252de';
  end if;

  v_cta_text := lower(coalesce(nullif(trim(v_design->>'ctaText'), ''), '#ffffff'));
  if v_cta_text !~ '^#[0-9a-f]{6}$' then
    v_cta_text := '#ffffff';
  end if;

  v_logo_placement := lower(coalesce(nullif(trim(v_design->>'logoPlacement'), ''), 'center'));
  if v_logo_placement not in ('left', 'center', 'right') then
    v_logo_placement := 'center';
  end if;

  v_radius := lower(coalesce(nullif(trim(v_design->>'borderRadius'), ''), 'soft'));
  if v_radius not in ('soft', 'sharp') then
    v_radius := 'soft';
  end if;

  return jsonb_build_object(
    'ok', true,
    'published', true,
    'page', jsonb_build_object(
      'slug', v_row.slug,
      'company_display_name', coalesce(
        nullif(trim(v_snap->>'company_display_name'), ''),
        v_row.company_display_name
      ),
      'program_display_name', coalesce(
        nullif(trim(v_snap->>'program_display_name'), ''),
        v_row.program_display_name
      ),
      'headline', coalesce(nullif(trim(v_snap->>'headline'), ''), v_row.headline),
      'intro', coalesce(nullif(trim(v_snap->>'intro'), ''), v_row.intro),
      'benefits_text', coalesce(nullif(trim(v_snap->>'benefits_text'), ''), v_row.benefits_text),
      'support_contact', v_row.support_contact,
      'terms_url', v_row.terms_url,
      'privacy_url', v_row.privacy_url,
      'logo_path', v_row.logo_path,
      'commission_summary', null,
      'public_path', '/join/sales-partner/' || v_row.slug,
      'published_at', v_row.published_at,
      'design', jsonb_build_object(
        'templateId', v_template,
        'heroBackground', v_hero_bg,
        'heroText', v_hero_text,
        'accentColor', v_accent,
        'ctaBackground', v_cta_bg,
        'ctaText', v_cta_text,
        'logoPlacement', v_logo_placement,
        'borderRadius', v_radius
      )
    )
  );
end;
$function$;

revoke all on function public.get_public_sales_partner_recruitment_landing(text) from public;
grant execute on function public.get_public_sales_partner_recruitment_landing(text) to anon, authenticated;

commit;
