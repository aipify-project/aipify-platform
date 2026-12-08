-- ROLLBACK / recovery for 20261208193000_sales_partner_public_recruitment_page_studio_design_v1
-- Restores public read RPC without design block (prior Continuation V2 shape).
-- Nondestructive: no row deletes.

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
      'published_at', v_row.published_at
    )
  );
end;
$function$;

revoke all on function public.get_public_sales_partner_recruitment_landing(text) from public;
grant execute on function public.get_public_sales_partner_recruitment_landing(text) to anon, authenticated;

commit;
