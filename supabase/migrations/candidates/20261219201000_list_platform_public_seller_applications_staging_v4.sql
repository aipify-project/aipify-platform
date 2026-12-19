-- STAGING ONLY. Recreate the live Production list reader.
-- Production already has list_platform_public_seller_applications. Do not apply there.
-- Do NOT apply without exact owner YES. Nondestructive. No application writes.

create or replace function public.list_platform_public_seller_applications()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_rows jsonb := '[]'::jsonb;
  v_total integer := 0;
begin
  perform public._ppsf258_require_platform_access();

  select
    coalesce(jsonb_agg(
      jsonb_build_object(
        'profile_id', g.id,
        'organization_id', g.organization_id,
        'customer_number', c.customer_number,
        'full_name', g.full_name,
        'company_name', coalesce(nullif(btrim(g.company_name), ''), nullif(btrim(c.company_name), '')),
        'email', g.email,
        'country', g.country,
        'partner_status', g.partner_status,
        'certification_status', g.certification_status,
        'training_progress_pct', g.training_progress_pct,
        'created_at', g.created_at,
        'application_reference', c.customer_number
      )
      order by g.created_at desc nulls last
    ), '[]'::jsonb),
    count(*)::integer
  into v_rows, v_total
  from public.growth_partner_app_profiles g
  left join public.customers c on c.id = g.organization_id;

  return jsonb_build_object(
    'ok', true,
    'total', coalesce(v_total, 0),
    'applications', coalesce(v_rows, '[]'::jsonb),
    'privacy_note', 'Platform operators see seller application metadata required for review. Do not export personal data without authorization.'
  );
end;
$$;

revoke all on function public.list_platform_public_seller_applications() from public, anon;
grant execute on function public.list_platform_public_seller_applications() to authenticated;
