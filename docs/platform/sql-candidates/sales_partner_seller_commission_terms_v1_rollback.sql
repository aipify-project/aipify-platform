-- =============================================================================
-- ROLLBACK / RECOVERY — Company Seller Commission Terms V1
-- =============================================================================
-- Nondestructive preference: drop NEW RPCs and restore prior public apply +
-- recruitment publish signatures. Does NOT delete acceptance evidence rows
-- or published version history unless owner explicitly requests purge.
--
-- Token: YES_PRODUCTION_ROLLBACK_SELLER_COMMISSION_TERMS_V1
-- =============================================================================

begin;

-- New seller-facing RPCs
drop function if exists public.reaccept_seller_sales_partner_commission_terms(uuid, uuid, boolean, uuid, integer, text, text);
drop function if exists public.get_seller_sales_partner_commission_terms(uuid, uuid, text);

-- Terms admin / public (corrected signatures)
drop function if exists public.publish_sales_partner_seller_commission_terms(text, boolean, text, text);
drop function if exists public.save_sales_partner_seller_commission_terms_draft(text, text, text, text, text, integer);
drop function if exists public.get_sales_partner_seller_commission_terms(text, text);
drop function if exists public.get_public_sales_partner_seller_commission_terms(text, text);

-- Helpers
drop function if exists public._sp_seller_terms_version_json(public.sales_partner_seller_commission_terms_versions);
drop function if exists public._sp_seller_commission_terms_assert_membership(uuid, uuid);
drop function if exists public._sp_seller_commission_terms_published(uuid, uuid, text);
drop function if exists public._sp_seller_commission_terms_assert_locale(text);
drop function if exists public._sp_seller_commission_terms_content_hash(text);
drop function if exists public._sp_seller_commission_terms_sanitize_html(text);

-- Restore pre-gate public apply (6-arg) from recruitment read/apply baseline.
drop function if exists public.submit_public_sales_partner_seller_application(text, text, text, text, text, text, boolean, uuid, integer, text);
drop function if exists public.submit_public_sales_partner_seller_application(text, text, text, text, text, text, boolean, uuid, integer, text, text);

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

revoke all on function public.submit_public_sales_partner_seller_application(text, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.submit_public_sales_partner_seller_application(text, text, text, text, text, text)
  to anon, authenticated;

-- Restore recruitment publish without terms gate (prior merchant writer shape).
create or replace function public.publish_sales_partner_recruitment_landing(
  p_program_key text,
  p_confirmation boolean,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_key text;
  v_program uuid;
  v_row public.sales_partner_recruitment_landings%rowtype;
  v_slug text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if p_confirmation is not true then
    return jsonb_build_object('ok', false, 'reason', 'confirmation_required', 'persisted', false);
  end if;

  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key', 'persisted', false);
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  select * into v_row
  from public.sales_partner_recruitment_landings r
  where r.owner_tenant_id = v_org and r.program_id = v_program
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'landing_not_found', 'persisted', false);
  end if;

  if nullif(trim(v_row.headline), '') is null or nullif(trim(v_row.intro), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'incomplete_draft', 'persisted', false);
  end if;

  v_slug := coalesce(
    nullif(trim(v_row.slug), ''),
    lower(substr(replace(v_org::text, '-', ''), 1, 12))
  );

  update public.sales_partner_recruitment_landings
  set
    status = 'published',
    slug = v_slug,
    published_snapshot = jsonb_build_object(
      'company_display_name', company_display_name,
      'program_display_name', program_display_name,
      'headline', headline,
      'intro', intro,
      'benefits_text', benefits_text,
      'locale_versions', locale_versions,
      'published_by', auth.uid(),
      'published_at', now()
    ),
    published_at = now(),
    updated_at = now()
  where id = v_row.id
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', nullif(trim(p_idempotency_key), ''),
    'landing', jsonb_build_object(
      'id', v_row.id,
      'slug', v_row.slug,
      'status', v_row.status,
      'public_path', '/join/' || v_row.slug,
      'published_at', v_row.published_at
    )
  );
end;
$function$;

-- UI aliases + approval membership chain (additive candidate)
drop function if exists public.get_sales_partner_seller_commission_terms_bundle(text);
drop function if exists public.upsert_sales_partner_seller_commission_terms_draft(text, text, text, text);
-- Note: decide_sales_partner_seller_application remains; restore prior body requires
-- re-applying supabase/migrations/candidates/20261204180000_sales_partner_merchant_operational_writers_v1.sql
-- under a separate owner YES if full decide rollback is required.

-- Tables / acceptance evidence retained by default (history preservation).
-- Optional purge requires a separate owner YES naming destructive purge.

commit;
