-- =============================================================================
-- SALES PARTNER — COMPANY SELLER COMMISSION TERMS V1 (PROTECTED SQL CANDIDATE)
-- =============================================================================
-- Agent 1 Core contract. NOT APPLIED without separate owner YES.
--
-- Purpose:
--   Organization + seller-program owned terms documents with draft/published
--   immutable versions, language variants, publication history, and acceptance
--   evidence on seller applications.
--
-- Financial separation:
--   This document is NOT a commission calculation engine. Rates / triggers /
--   recurring duration / payouts remain product-level and settlement Core.
--
-- Recruitment gate:
--   Publishing recruitment and accepting new applications requires a published
--   terms version. Existing sellers and historical commissions are untouched.
-- =============================================================================

begin;

create table if not exists public.sales_partner_seller_commission_terms_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  program_id uuid not null,
  document_key text not null default 'seller_commission_terms',
  title text not null default '',
  status text not null default 'draft'
    check (status in ('draft', 'published', 'archived')),
  current_draft_version_id uuid,
  current_published_version_id uuid,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, program_id, document_key)
);

create table if not exists public.sales_partner_seller_commission_terms_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null
    references public.sales_partner_seller_commission_terms_documents (id) on delete cascade,
  organization_id uuid not null,
  program_id uuid not null,
  version_number integer not null check (version_number >= 1),
  locale text not null,
  title text not null,
  body_html_sanitized text not null,
  content_hash text not null
    check (content_hash ~ '^[a-f0-9]{64}$'),
  status text not null default 'draft'
    check (status in ('draft', 'published')),
  published_at timestamptz,
  effective_at timestamptz,
  published_by_auth_user_id uuid,
  created_by_auth_user_id uuid,
  created_at timestamptz not null default timezone('utc', now()),
  unique (document_id, version_number, locale)
);

create table if not exists public.sales_partner_seller_commission_terms_acceptances (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  program_id uuid not null,
  application_id uuid,
  applicant_identity text not null,
  version_id uuid not null
    references public.sales_partner_seller_commission_terms_versions (id),
  version_number integer not null,
  content_hash text not null
    check (content_hash ~ '^[a-f0-9]{64}$'),
  accepted_locale text not null,
  acceptance_action text not null default 'accept'
    check (acceptance_action in ('accept', 'reaccept')),
  accepted_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists sp_seller_terms_acceptances_app_idx
  on public.sales_partner_seller_commission_terms_acceptances (application_id);

create index if not exists sp_seller_terms_versions_pub_idx
  on public.sales_partner_seller_commission_terms_versions (organization_id, program_id, status, locale);

-- Acceptance columns on applications (additive; preserve history).
alter table public.sales_partner_seller_applications
  add column if not exists accepted_terms_version_id uuid,
  add column if not exists accepted_terms_version_number integer,
  add column if not exists accepted_terms_content_hash text,
  add column if not exists accepted_terms_locale text,
  add column if not exists accepted_terms_at timestamptz;

alter table public.sales_partner_seller_commission_terms_documents enable row level security;
alter table public.sales_partner_seller_commission_terms_versions enable row level security;
alter table public.sales_partner_seller_commission_terms_acceptances enable row level security;

revoke all on public.sales_partner_seller_commission_terms_documents from public, anon, authenticated;
revoke all on public.sales_partner_seller_commission_terms_versions from public, anon, authenticated;
revoke all on public.sales_partner_seller_commission_terms_acceptances from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Helper: published terms required for recruitment
-- ---------------------------------------------------------------------------
create or replace function public._sp_seller_commission_terms_published(
  p_organization_id uuid,
  p_program_id uuid
)
returns public.sales_partner_seller_commission_terms_versions
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_row public.sales_partner_seller_commission_terms_versions%rowtype;
begin
  select v.* into v_row
  from public.sales_partner_seller_commission_terms_documents d
  join public.sales_partner_seller_commission_terms_versions v
    on v.id = d.current_published_version_id
  where d.organization_id = p_organization_id
    and d.program_id = p_program_id
    and d.document_key = 'seller_commission_terms'
    and d.status = 'published'
    and v.status = 'published'
  limit 1;
  return v_row;
end;
$function$;

-- ---------------------------------------------------------------------------
-- Get workspace (owner/admin)
-- ---------------------------------------------------------------------------
create or replace function public.get_sales_partner_seller_commission_terms(
  p_program_key text default 'tenant_commercial'
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_program uuid;
  v_doc public.sales_partner_seller_commission_terms_documents%rowtype;
  v_draft public.sales_partner_seller_commission_terms_versions%rowtype;
  v_pub public.sales_partner_seller_commission_terms_versions%rowtype;
  v_history jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  select * into v_doc
  from public.sales_partner_seller_commission_terms_documents d
  where d.organization_id = v_org
    and d.program_id = v_program
    and d.document_key = 'seller_commission_terms'
  limit 1;

  if not found then
    return jsonb_build_object(
      'ok', true,
      'organization_id', v_org,
      'program_id', v_program,
      'document_id', null,
      'publication_status', 'missing',
      'draft', null,
      'published', null,
      'history', '[]'::jsonb
    );
  end if;

  if v_doc.current_draft_version_id is not null then
    select * into v_draft from public.sales_partner_seller_commission_terms_versions
    where id = v_doc.current_draft_version_id;
  end if;
  if v_doc.current_published_version_id is not null then
    select * into v_pub from public.sales_partner_seller_commission_terms_versions
    where id = v_doc.current_published_version_id;
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'version_id', v.id,
      'version_number', v.version_number,
      'locale', v.locale,
      'title', v.title,
      'published_at', v.published_at
    ) order by v.version_number desc
  ), '[]'::jsonb)
  into v_history
  from public.sales_partner_seller_commission_terms_versions v
  where v.document_id = v_doc.id
    and v.status = 'published';

  return jsonb_build_object(
    'ok', true,
    'organization_id', v_org,
    'program_id', v_program,
    'document_id', v_doc.id,
    'publication_status', v_doc.status,
    'draft', case when v_draft.id is null then null else jsonb_build_object(
      'version_id', v_draft.id,
      'version_number', v_draft.version_number,
      'locale', v_draft.locale,
      'title', v_draft.title,
      'body_html_sanitized', v_draft.body_html_sanitized,
      'content_hash', v_draft.content_hash,
      'status', v_draft.status,
      'published_at', v_draft.published_at,
      'effective_at', v_draft.effective_at
    ) end,
    'published', case when v_pub.id is null then null else jsonb_build_object(
      'version_id', v_pub.id,
      'version_number', v_pub.version_number,
      'locale', v_pub.locale,
      'title', v_pub.title,
      'body_html_sanitized', v_pub.body_html_sanitized,
      'content_hash', v_pub.content_hash,
      'status', v_pub.status,
      'published_at', v_pub.published_at,
      'effective_at', v_pub.effective_at
    ) end,
    'history', v_history
  );
end;
$function$;

-- ---------------------------------------------------------------------------
-- Save draft (creates document + version; never publishes)
-- ---------------------------------------------------------------------------
create or replace function public.save_sales_partner_seller_commission_terms_draft(
  p_title text,
  p_locale text,
  p_body_html_sanitized text,
  p_content_hash text,
  p_idempotency_key text,
  p_program_key text default 'tenant_commercial'
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_program uuid;
  v_doc public.sales_partner_seller_commission_terms_documents%rowtype;
  v_ver public.sales_partner_seller_commission_terms_versions%rowtype;
  v_next int;
  v_locale text;
  v_title text;
  v_body text;
  v_hash text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required', 'persisted', false);
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  v_title := left(trim(coalesce(p_title, '')), 200);
  v_locale := lower(trim(coalesce(p_locale, '')));
  v_body := coalesce(p_body_html_sanitized, '');
  v_hash := lower(trim(coalesce(p_content_hash, '')));

  if v_title = '' then
    return jsonb_build_object('ok', false, 'reason', 'title_required', 'persisted', false);
  end if;
  if v_locale !~ '^[a-z]{2}(-[a-z]{2})?$' then
    return jsonb_build_object('ok', false, 'reason', 'locale_required', 'persisted', false);
  end if;
  if length(trim(regexp_replace(v_body, '<[^>]+>', ' ', 'g'))) = 0 then
    return jsonb_build_object('ok', false, 'reason', 'body_required', 'persisted', false);
  end if;
  if v_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'reason', 'hash_required', 'persisted', false);
  end if;

  select * into v_doc
  from public.sales_partner_seller_commission_terms_documents d
  where d.organization_id = v_org
    and d.program_id = v_program
    and d.document_key = 'seller_commission_terms'
  for update;

  if not found then
    insert into public.sales_partner_seller_commission_terms_documents (
      organization_id, program_id, document_key, title, status
    ) values (
      v_org, v_program, 'seller_commission_terms', v_title, 'draft'
    )
    returning * into v_doc;
    v_next := 1;
  else
    select coalesce(max(version_number), 0) + 1 into v_next
    from public.sales_partner_seller_commission_terms_versions
    where document_id = v_doc.id;
    -- Reuse open draft row when present (same locale) — else new version number.
    if v_doc.current_draft_version_id is not null then
      select * into v_ver
      from public.sales_partner_seller_commission_terms_versions
      where id = v_doc.current_draft_version_id
        and status = 'draft'
      for update;
      if found then
        update public.sales_partner_seller_commission_terms_versions
        set title = v_title,
            locale = v_locale,
            body_html_sanitized = v_body,
            content_hash = v_hash
        where id = v_ver.id
        returning * into v_ver;

        update public.sales_partner_seller_commission_terms_documents
        set title = v_title,
            updated_at = timezone('utc', now()),
            status = case when status = 'published' then 'published' else 'draft' end
        where id = v_doc.id;

        return jsonb_build_object(
          'ok', true,
          'persisted', true,
          'document_id', v_doc.id,
          'version_id', v_ver.id,
          'version_number', v_ver.version_number,
          'status', 'draft'
        );
      end if;
    end if;
  end if;

  insert into public.sales_partner_seller_commission_terms_versions (
    document_id, organization_id, program_id, version_number, locale, title,
    body_html_sanitized, content_hash, status, created_by_auth_user_id
  ) values (
    v_doc.id, v_org, v_program, v_next, v_locale, v_title,
    v_body, v_hash, 'draft', auth.uid()
  )
  returning * into v_ver;

  update public.sales_partner_seller_commission_terms_documents
  set title = v_title,
      current_draft_version_id = v_ver.id,
      updated_at = timezone('utc', now()),
      status = case when status = 'published' then 'published' else 'draft' end
  where id = v_doc.id;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'document_id', v_doc.id,
    'version_id', v_ver.id,
    'version_number', v_ver.version_number,
    'status', 'draft'
  );
end;
$function$;

-- ---------------------------------------------------------------------------
-- Publish draft → immutable published version (new version on material change)
-- ---------------------------------------------------------------------------
create or replace function public.publish_sales_partner_seller_commission_terms(
  p_idempotency_key text,
  p_confirmation boolean default false,
  p_program_key text default 'tenant_commercial'
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_program uuid;
  v_doc public.sales_partner_seller_commission_terms_documents%rowtype;
  v_draft public.sales_partner_seller_commission_terms_versions%rowtype;
  v_now timestamptz := timezone('utc', now());
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if p_confirmation is not true then
    return jsonb_build_object('ok', false, 'reason', 'confirmation_required', 'persisted', false);
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required', 'persisted', false);
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  select * into v_doc
  from public.sales_partner_seller_commission_terms_documents d
  where d.organization_id = v_org
    and d.program_id = v_program
    and d.document_key = 'seller_commission_terms'
  for update;

  if not found or v_doc.current_draft_version_id is null then
    return jsonb_build_object('ok', false, 'reason', 'draft_required', 'persisted', false);
  end if;

  select * into v_draft
  from public.sales_partner_seller_commission_terms_versions
  where id = v_doc.current_draft_version_id
  for update;

  if not found or v_draft.status <> 'draft' then
    return jsonb_build_object('ok', false, 'reason', 'draft_required', 'persisted', false);
  end if;

  update public.sales_partner_seller_commission_terms_versions
  set status = 'published',
      published_at = v_now,
      effective_at = v_now,
      published_by_auth_user_id = auth.uid()
  where id = v_draft.id
  returning * into v_draft;

  update public.sales_partner_seller_commission_terms_documents
  set status = 'published',
      current_published_version_id = v_draft.id,
      current_draft_version_id = null,
      updated_at = v_now
  where id = v_doc.id;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'document_id', v_doc.id,
    'version_id', v_draft.id,
    'version_number', v_draft.version_number,
    'status', 'published',
    'published_at', v_draft.published_at
  );
end;
$function$;

-- ---------------------------------------------------------------------------
-- Public published terms (anon-safe; never drafts)
-- ---------------------------------------------------------------------------
create or replace function public.get_public_sales_partner_seller_commission_terms(
  p_slug text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_slug text;
  v_landing public.sales_partner_recruitment_landings%rowtype;
  v_pub public.sales_partner_seller_commission_terms_versions%rowtype;
begin
  v_slug := lower(trim(coalesce(p_slug, '')));
  if v_slug = '' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_slug');
  end if;

  select * into v_landing
  from public.sales_partner_recruitment_landings r
  where r.slug = v_slug
    and r.status = 'published'
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  v_pub := public._sp_seller_commission_terms_published(
    v_landing.owner_tenant_id,
    v_landing.program_id
  );

  if v_pub.id is null then
    return jsonb_build_object('ok', false, 'reason', 'terms_missing');
  end if;

  return jsonb_build_object(
    'ok', true,
    'organization_id', v_landing.owner_tenant_id,
    'program_id', v_landing.program_id,
    'company_display_name', v_landing.company_display_name,
    'company_logo_path', v_landing.logo_path,
    'version_id', v_pub.id,
    'version_number', v_pub.version_number,
    'locale', v_pub.locale,
    'title', v_pub.title,
    'body_html_sanitized', v_pub.body_html_sanitized,
    'content_hash', v_pub.content_hash,
    'published_at', v_pub.published_at,
    'effective_at', coalesce(v_pub.effective_at, v_pub.published_at)
  );
end;
$function$;

revoke all on function public.get_sales_partner_seller_commission_terms(text) from public, anon, authenticated;
revoke all on function public.save_sales_partner_seller_commission_terms_draft(text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.publish_sales_partner_seller_commission_terms(text, boolean, text) from public, anon, authenticated;
revoke all on function public.get_public_sales_partner_seller_commission_terms(text) from public, anon, authenticated;
revoke all on function public._sp_seller_commission_terms_published(uuid, uuid) from public, anon, authenticated;

grant execute on function public.get_sales_partner_seller_commission_terms(text) to authenticated;
grant execute on function public.save_sales_partner_seller_commission_terms_draft(text, text, text, text, text, text) to authenticated;
grant execute on function public.publish_sales_partner_seller_commission_terms(text, boolean, text) to authenticated;
grant execute on function public.get_public_sales_partner_seller_commission_terms(text) to anon, authenticated;

commit;
