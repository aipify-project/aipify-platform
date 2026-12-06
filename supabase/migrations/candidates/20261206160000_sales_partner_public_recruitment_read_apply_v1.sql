-- CANDIDATE ONLY — do not apply without exact owner YES.
-- Agent 2 ownership: public merchant Sales Partner recruitment read + apply.
-- Staging target only until separate Production pack: auedugihkduoaikfusqe
-- Exposes published fields for slug only. Never returns drafts, applications,
-- tenant metadata, seller identities, or unpublished rows.
-- Depends: sales_partner_recruitment_landings + sales_partner_seller_applications (Y2).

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
    -- Fail closed — do not distinguish unpublished vs unknown to callers.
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

create or replace function public.submit_public_sales_partner_seller_application(
  p_slug text,
  p_applicant_email text,
  p_full_name text,
  p_company_name text,
  p_honeypot text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_slug text;
  v_email text;
  v_name text;
  v_company text;
  v_idem text;
  v_landing public.sales_partner_recruitment_landings%rowtype;
  v_existing public.sales_partner_seller_applications%rowtype;
  v_row public.sales_partner_seller_applications%rowtype;
begin
  -- Anti-spam: filled honeypot looks like success without persisting.
  if nullif(trim(coalesce(p_honeypot, '')), '') is not null then
    return jsonb_build_object('ok', true, 'persisted', false, 'reason', 'ignored');
  end if;

  v_slug := lower(trim(coalesce(p_slug, '')));
  if v_slug = '' or length(v_slug) > 80 or v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_slug', 'persisted', false);
  end if;

  v_email := lower(trim(coalesce(p_applicant_email, '')));
  v_name := trim(coalesce(p_full_name, ''));
  v_company := nullif(trim(coalesce(p_company_name, '')), '');
  v_idem := trim(coalesce(p_idempotency_key, ''));

  if v_email = '' or position('@' in v_email) < 2 or length(v_email) > 320 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_email', 'persisted', false);
  end if;
  if v_name = '' or length(v_name) > 200 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_name', 'persisted', false);
  end if;
  if v_idem = '' or length(v_idem) > 120 then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required', 'persisted', false);
  end if;

  select * into v_landing
  from public.sales_partner_recruitment_landings r
  where r.slug = v_slug
    and r.status = 'published'
  for share;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found', 'persisted', false);
  end if;

  select * into v_existing
  from public.sales_partner_seller_applications a
  where a.owner_tenant_id = v_landing.owner_tenant_id
    and a.program_id = v_landing.program_id
    and a.idempotency_key = v_idem
  limit 1;

  if found then
    return jsonb_build_object(
      'ok', true,
      'persisted', false,
      'reason', 'idempotent_replay',
      'application_id', v_existing.id,
      'status', v_existing.status
    );
  end if;

  if exists (
    select 1
    from public.sales_partner_seller_applications a
    where a.owner_tenant_id = v_landing.owner_tenant_id
      and a.program_id = v_landing.program_id
      and lower(a.applicant_email) = v_email
      and a.status = 'pending'
  ) then
    return jsonb_build_object(
      'ok', true,
      'persisted', false,
      'reason', 'duplicate_pending',
      'status', 'pending'
    );
  end if;

  insert into public.sales_partner_seller_applications (
    program_id,
    owner_tenant_id,
    applicant_email,
    full_name,
    company_name,
    status,
    recruitment_landing_id,
    idempotency_key
  ) values (
    v_landing.program_id,
    v_landing.owner_tenant_id,
    v_email,
    v_name,
    v_company,
    'pending',
    v_landing.id,
    v_idem
  )
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'application_id', v_row.id,
    'status', v_row.status
  );
end;
$function$;

revoke all on function public.get_public_sales_partner_recruitment_landing(text)
  from public, anon, authenticated;
revoke all on function public.submit_public_sales_partner_seller_application(text, text, text, text, text, text)
  from public, anon, authenticated;

grant execute on function public.get_public_sales_partner_recruitment_landing(text)
  to anon, authenticated;
grant execute on function public.submit_public_sales_partner_seller_application(text, text, text, text, text, text)
  to anon, authenticated;

commit;
