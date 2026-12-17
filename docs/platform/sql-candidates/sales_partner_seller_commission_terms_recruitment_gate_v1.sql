-- =============================================================================
-- SELLER COMMISSION TERMS — RECRUITMENT + APPLICATION GATE (PROTECTED SQL)
-- FINAL CORRECTION — shared Agent 1 + Agent 2 Core contract
-- =============================================================================
-- Depends on: sales_partner_seller_commission_terms_v1.sql
-- NOT APPLIED without separate owner YES.
--
-- Atomic current-version enforcement on application submit (rejects stale /
-- concurrent publish). Preserves existing recruitment landing publish fields
-- (branding, locale_versions, notifications behavior) while adding terms gate.
-- Does not suspend existing sellers or alter commission history.
-- =============================================================================

begin;

-- Replace prior 6-arg and interim 11-arg signatures.
drop function if exists public.submit_public_sales_partner_seller_application(text, text, text, text, text, text);
drop function if exists public.submit_public_sales_partner_seller_application(text, text, text, text, text, text, boolean, uuid, integer, text, text);

create or replace function public.submit_public_sales_partner_seller_application(
  p_slug text,
  p_applicant_email text,
  p_full_name text,
  p_company_name text,
  p_honeypot text,
  p_idempotency_key text,
  p_terms_accepted boolean default false,
  p_accepted_terms_version_id uuid default null,
  p_accepted_terms_version_number integer default null,
  p_accepted_terms_locale text default null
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
  v_doc public.sales_partner_seller_commission_terms_documents%rowtype;
  v_terms public.sales_partner_seller_commission_terms_versions%rowtype;
  v_locale text;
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

  -- Mandatory explicit consent (never preselected).
  if p_terms_accepted is not true then
    return jsonb_build_object('ok', false, 'reason', 'consent_required', 'persisted', false);
  end if;

  -- Atomic current-version lock: concurrent publish cannot race acceptance.
  select * into v_doc
  from public.sales_partner_seller_commission_terms_documents d
  where d.organization_id = v_landing.owner_tenant_id
    and d.program_id = v_landing.program_id
    and d.document_key = 'seller_commission_terms'
  for update;

  if not found
     or v_doc.status <> 'published'
     or v_doc.current_published_version_number is null then
    return jsonb_build_object('ok', false, 'reason', 'terms_missing', 'persisted', false);
  end if;

  v_locale := lower(trim(coalesce(p_accepted_terms_locale, '')));
  if v_locale = '' then
    return jsonb_build_object('ok', false, 'reason', 'locale_required', 'persisted', false);
  end if;

  select * into v_terms
  from public.sales_partner_seller_commission_terms_versions v
  where v.document_id = v_doc.id
    and v.version_number = v_doc.current_published_version_number
    and v.locale = v_locale
    and v.status = 'published'
  for share;

  if not found then
    -- Fall back to source / any published locale of the locked current version.
    v_terms := public._sp_seller_commission_terms_published(
      v_landing.owner_tenant_id,
      v_landing.program_id,
      v_locale
    );
  end if;

  if v_terms.id is null
     or v_terms.version_number is distinct from v_doc.current_published_version_number then
    return jsonb_build_object('ok', false, 'reason', 'terms_missing', 'persisted', false);
  end if;

  -- Client may only claim version id + number + locale; hash is Core-authoritative.
  if p_accepted_terms_version_id is distinct from v_terms.id
     or p_accepted_terms_version_number is distinct from v_terms.version_number
     or v_locale is distinct from v_terms.locale then
    return jsonb_build_object('ok', false, 'reason', 'stale_or_invalid_version', 'persisted', false);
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
    idempotency_key,
    accepted_terms_version_id,
    accepted_terms_version_number,
    accepted_terms_content_hash,
    accepted_terms_locale,
    accepted_terms_at
  ) values (
    v_landing.program_id,
    v_landing.owner_tenant_id,
    v_email,
    v_name,
    v_company,
    'pending',
    v_landing.id,
    v_idem,
    v_terms.id,
    v_terms.version_number,
    v_terms.content_hash,
    v_terms.locale,
    timezone('utc', now())
  )
  returning * into v_row;

  insert into public.sales_partner_seller_commission_terms_acceptances (
    organization_id,
    program_id,
    application_id,
    applicant_identity,
    version_id,
    version_number,
    content_hash,
    accepted_locale,
    acceptance_action
  ) values (
    v_landing.owner_tenant_id,
    v_landing.program_id,
    v_row.id,
    v_email,
    v_terms.id,
    v_terms.version_number,
    v_terms.content_hash,
    v_terms.locale,
    'accept'
  );

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'application_id', v_row.id,
    'status', v_row.status,
    'accepted_terms_version_id', v_terms.id,
    'accepted_terms_version_number', v_terms.version_number,
    'accepted_terms_content_hash', v_terms.content_hash,
    'accepted_terms_locale', v_terms.locale
  );
end;
$function$;

revoke all on function public.submit_public_sales_partner_seller_application(
  text, text, text, text, text, text, boolean, uuid, integer, text
) from public, anon, authenticated;

grant execute on function public.submit_public_sales_partner_seller_application(
  text, text, text, text, text, text, boolean, uuid, integer, text
) to anon, authenticated;

-- Gate recruitment publish on published company seller terms.
-- Preserves existing branding / locale_versions / snapshot shape; adds terms refs.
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
  v_terms public.sales_partner_seller_commission_terms_versions%rowtype;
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

  v_terms := public._sp_seller_commission_terms_published(v_org, v_program, null);
  if v_terms.id is null then
    return jsonb_build_object('ok', false, 'reason', 'terms_missing', 'persisted', false);
  end if;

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
      'published_at', now(),
      'seller_terms_version_id', v_terms.id,
      'seller_terms_version_number', v_terms.version_number,
      'seller_terms_locale', v_terms.locale,
      'seller_terms_content_hash', v_terms.content_hash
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
      'published_at', v_row.published_at,
      'seller_terms_version_id', v_terms.id,
      'seller_terms_version_number', v_terms.version_number
    )
  );
end;
$function$;

commit;
