-- =============================================================================
-- SALES PARTNER — COMPANY SELLER COMMISSION TERMS V1 (PROTECTED SQL CANDIDATE)
-- FINAL CORRECTION — shared Agent 1 + Agent 2 Core contract
-- =============================================================================
-- NOT APPLIED without separate owner YES (see consolidated YES pack).
--
-- Corrections vs prior candidate:
--   1) Authoritative HTML sanitize is the APP trusted allowlist parser
--      (lib/sales-partner-commercial-product/seller-commission-terms-sanitize.ts).
--      Core SQL applies defense-in-depth sanitize + authoritative content hash.
--      Never trust browser-supplied sanitized HTML/hash as sole authority.
--   2) Independent draft / published translations per locale of the same
--      version_number (changing one language never overwrites another)
--   3) Global Language Center locale enablement consumed dynamically
--   4) Authorized seller read: current, accepted, history, reacceptance
--      Reacceptance is version_number based — locale switch within the same
--      published version_number does NOT require reacceptance.
--
-- Financial separation unchanged: document is NOT a commission calculation engine.
-- =============================================================================

begin;

create table if not exists public.sales_partner_seller_commission_terms_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  program_id uuid not null,
  document_key text not null default 'seller_commission_terms',
  title text not null default '',
  source_locale text not null default 'en',
  status text not null default 'draft'
    check (status in ('draft', 'published', 'archived')),
  current_published_version_number integer
    check (current_published_version_number is null or current_published_version_number >= 1),
  current_published_version_id uuid,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, program_id, document_key)
);

-- Additive columns when earlier candidate shape already exists locally.
alter table public.sales_partner_seller_commission_terms_documents
  add column if not exists source_locale text not null default 'en';
alter table public.sales_partner_seller_commission_terms_documents
  add column if not exists current_published_version_number integer;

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

create unique index if not exists sp_seller_terms_one_draft_per_locale_uidx
  on public.sales_partner_seller_commission_terms_versions (document_id, locale)
  where status = 'draft';

create table if not exists public.sales_partner_seller_commission_terms_acceptances (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  program_id uuid not null,
  application_id uuid,
  seller_user_id uuid,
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

alter table public.sales_partner_seller_commission_terms_acceptances
  add column if not exists seller_user_id uuid;

create index if not exists sp_seller_terms_acceptances_app_idx
  on public.sales_partner_seller_commission_terms_acceptances (application_id);

create index if not exists sp_seller_terms_acceptances_seller_idx
  on public.sales_partner_seller_commission_terms_acceptances (organization_id, program_id, seller_user_id);

create index if not exists sp_seller_terms_versions_pub_idx
  on public.sales_partner_seller_commission_terms_versions (organization_id, program_id, status, locale, version_number);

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
-- Trusted server-side sanitize (never skip from RPC callers)
-- ---------------------------------------------------------------------------
create or replace function public._sp_seller_commission_terms_sanitize_html(p_raw text)
returns text
language plpgsql
immutable
security definer
set search_path to 'public'
as $function$
declare
  v_html text := coalesce(p_raw, '');
begin
  if length(trim(v_html)) = 0 then
    return '';
  end if;

  -- Remove dangerous blocks / tags.
  v_html := regexp_replace(v_html, '<script[\s\S]*?</script>', '', 'gi');
  v_html := regexp_replace(v_html, '<style[\s\S]*?</style>', '', 'gi');
  v_html := regexp_replace(v_html, '<!--[\s\S]*?-->', '', 'g');
  v_html := regexp_replace(
    v_html,
    '</?(?:iframe|object|embed|form|input|button|svg|math|link|meta|base|textarea|select)[^>]*>',
    '',
    'gi'
  );

  -- Strip event-handler attributes.
  v_html := regexp_replace(v_html, '\s+on[a-zA-Z]+\s*=\s*"[^"]*"', '', 'gi');
  v_html := regexp_replace(v_html, '\s+on[a-zA-Z]+\s*=\s*''[^'']*''', '', 'gi');
  v_html := regexp_replace(v_html, '\s+on[a-zA-Z]+\s*=\s*[^\s>]+', '', 'gi');

  -- Neutralize javascript:/data: URLs in href/src.
  v_html := regexp_replace(
    v_html,
    '(href|src)\s*=\s*("|'')\s*(javascript|data|vbscript)\s*:',
    '\1=\2rejected:',
    'gi'
  );

  -- Drop disallowed tags while keeping allowlisted structure markers.
  -- Postgres ARE: use \y (word boundary). \b is backspace and incorrectly strips allowlisted tags.
  v_html := regexp_replace(
    v_html,
    '</?(?!(?:h[1-4]|p|br|strong|b|em|i|u|ul|ol|li|a|blockquote|div|span)\y)[a-zA-Z0-9]+[^>]*>',
    '',
    'gi'
  );

  return trim(v_html);
end;
$function$;

create or replace function public._sp_seller_commission_terms_content_hash(p_sanitized text)
returns text
language sql
immutable
security definer
set search_path to 'public', 'extensions'
as $function$
  select encode(extensions.digest(convert_to(coalesce(p_sanitized, ''), 'UTF8'), 'sha256'), 'hex');
$function$;

create or replace function public._sp_seller_commission_terms_assert_locale(p_locale text)
returns text
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_locale text := lower(trim(coalesce(p_locale, '')));
begin
  if v_locale !~ '^[a-z]{2}(-[a-z0-9]{2,8})?$' then
    raise exception 'locale_required' using errcode = '22023';
  end if;

  -- Consume Global Language Center dynamically — no hardcoded language list.
  if to_regclass('public.platform_language_definitions') is not null then
    if not exists (
      select 1
      from public.platform_language_definitions d
      where d.locale_id = v_locale
        and d.status = 'published'
        and d.customer_active is true
    ) then
      raise exception 'locale_not_enabled' using errcode = '22023';
    end if;
  end if;

  return v_locale;
end;
$function$;

-- Published source (or preferred locale) for recruitment / public gate.
create or replace function public._sp_seller_commission_terms_published(
  p_organization_id uuid,
  p_program_id uuid,
  p_preferred_locale text default null
)
returns public.sales_partner_seller_commission_terms_versions
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_doc public.sales_partner_seller_commission_terms_documents%rowtype;
  v_row public.sales_partner_seller_commission_terms_versions%rowtype;
  v_locale text := lower(trim(coalesce(p_preferred_locale, '')));
begin
  select * into v_doc
  from public.sales_partner_seller_commission_terms_documents d
  where d.organization_id = p_organization_id
    and d.program_id = p_program_id
    and d.document_key = 'seller_commission_terms'
    and d.status = 'published'
    and d.current_published_version_number is not null
  limit 1;

  if not found then
    return v_row;
  end if;

  if v_locale <> '' then
    select v.* into v_row
    from public.sales_partner_seller_commission_terms_versions v
    where v.document_id = v_doc.id
      and v.version_number = v_doc.current_published_version_number
      and v.locale = v_locale
      and v.status = 'published'
    limit 1;
    if found then
      return v_row;
    end if;
  end if;

  -- Prefer source locale of the current published version number.
  select v.* into v_row
  from public.sales_partner_seller_commission_terms_versions v
  where v.document_id = v_doc.id
    and v.version_number = v_doc.current_published_version_number
    and v.locale = v_doc.source_locale
    and v.status = 'published'
  limit 1;

  if found then
    return v_row;
  end if;

  -- Any published translation of the current version number.
  select v.* into v_row
  from public.sales_partner_seller_commission_terms_versions v
  where v.document_id = v_doc.id
    and v.version_number = v_doc.current_published_version_number
    and v.status = 'published'
  order by case when v.id = v_doc.current_published_version_id then 0 else 1 end, v.locale
  limit 1;

  return v_row;
end;
$function$;

create or replace function public._sp_seller_commission_terms_assert_membership(
  p_organization_id uuid,
  p_program_id uuid
)
returns void
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.sales_partner_program_memberships m
    join public.sales_partner_programs p on p.id = m.program_id
    where m.seller_user_id = auth.uid()
      and m.role = 'seller'
      and m.status = 'active'
      and m.program_id = p_program_id
      and p.id = p_program_id
      and p.owner_tenant_id = p_organization_id
      and p.kind = 'tenant_commercial'
      and coalesce(p.active, true) is true
  ) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
end;
$function$;

create or replace function public._sp_seller_terms_version_json(
  p_ver public.sales_partner_seller_commission_terms_versions
)
returns jsonb
language sql
immutable
as $function$
  select case
    when p_ver.id is null then null
    else jsonb_build_object(
      'version_id', p_ver.id,
      'version_number', p_ver.version_number,
      'locale', p_ver.locale,
      'title', p_ver.title,
      'body_html_sanitized', p_ver.body_html_sanitized,
      'content_hash', p_ver.content_hash,
      'status', p_ver.status,
      'published_at', p_ver.published_at,
      'effective_at', p_ver.effective_at
    )
  end;
$function$;

-- ---------------------------------------------------------------------------
-- Company workspace (owner/admin)
-- ---------------------------------------------------------------------------
create or replace function public.get_sales_partner_seller_commission_terms(
  p_program_key text default 'tenant_commercial',
  p_locale text default null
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
  v_locale text;
  v_draft public.sales_partner_seller_commission_terms_versions%rowtype;
  v_pub public.sales_partner_seller_commission_terms_versions%rowtype;
  v_drafts jsonb := '[]'::jsonb;
  v_published_locales jsonb := '[]'::jsonb;
  v_history jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);
  v_locale := nullif(lower(trim(coalesce(p_locale, ''))), '');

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
      'source_locale', coalesce(v_locale, 'en'),
      'publication_status', 'missing',
      'current_published_version_number', null,
      'draft', null,
      'published', null,
      'drafts', '[]'::jsonb,
      'published_locales', '[]'::jsonb,
      'history', '[]'::jsonb
    );
  end if;

  select coalesce(jsonb_agg(public._sp_seller_terms_version_json(v.*) order by v.locale), '[]'::jsonb)
  into v_drafts
  from public.sales_partner_seller_commission_terms_versions v
  where v.document_id = v_doc.id
    and v.status = 'draft';

  select coalesce(jsonb_agg(public._sp_seller_terms_version_json(v.*) order by v.locale), '[]'::jsonb)
  into v_published_locales
  from public.sales_partner_seller_commission_terms_versions v
  where v.document_id = v_doc.id
    and v.status = 'published'
    and v.version_number = v_doc.current_published_version_number;

  if v_locale is not null then
    select * into v_draft
    from public.sales_partner_seller_commission_terms_versions v
    where v.document_id = v_doc.id and v.status = 'draft' and v.locale = v_locale
    limit 1;
  else
    select * into v_draft
    from public.sales_partner_seller_commission_terms_versions v
    where v.document_id = v_doc.id and v.status = 'draft' and v.locale = v_doc.source_locale
    limit 1;
    if not found then
      select * into v_draft
      from public.sales_partner_seller_commission_terms_versions v
      where v.document_id = v_doc.id and v.status = 'draft'
      order by v.created_at desc
      limit 1;
    end if;
  end if;

  v_pub := public._sp_seller_commission_terms_published(v_org, v_program, coalesce(v_locale, v_doc.source_locale));

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'version_id', v.id,
      'version_number', v.version_number,
      'locale', v.locale,
      'title', v.title,
      'published_at', v.published_at,
      'content_hash', v.content_hash
    ) order by v.version_number desc, v.locale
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
    'source_locale', v_doc.source_locale,
    'publication_status', v_doc.status,
    'current_published_version_number', v_doc.current_published_version_number,
    'draft', public._sp_seller_terms_version_json(v_draft),
    'published', public._sp_seller_terms_version_json(v_pub),
    'drafts', v_drafts,
    'published_locales', v_published_locales,
    'history', v_history
  );
end;
$function$;

-- ---------------------------------------------------------------------------
-- Save draft — RAW HTML in; Core sanitizes + hashes. Per-locale isolation.
-- ---------------------------------------------------------------------------
drop function if exists public.save_sales_partner_seller_commission_terms_draft(text, text, text, text, text, text);

create or replace function public.save_sales_partner_seller_commission_terms_draft(
  p_title text,
  p_locale text,
  p_body_html text,
  p_idempotency_key text,
  p_program_key text default 'tenant_commercial',
  p_target_version_number integer default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_org uuid;
  v_program uuid;
  v_doc public.sales_partner_seller_commission_terms_documents%rowtype;
  v_ver public.sales_partner_seller_commission_terms_versions%rowtype;
  v_locale text;
  v_title text;
  v_body text;
  v_hash text;
  v_version_number integer;
  v_is_source boolean := false;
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

  begin
    v_locale := public._sp_seller_commission_terms_assert_locale(p_locale);
  exception
    when others then
      return jsonb_build_object('ok', false, 'reason', SQLERRM, 'persisted', false);
  end;

  v_title := left(trim(coalesce(p_title, '')), 200);
  if v_title = '' then
    return jsonb_build_object('ok', false, 'reason', 'title_required', 'persisted', false);
  end if;

  -- Authoritative sanitize + hash (ignore any client claims).
  v_body := public._sp_seller_commission_terms_sanitize_html(p_body_html);
  if length(trim(regexp_replace(v_body, '<[^>]+>', ' ', 'g'))) = 0 then
    return jsonb_build_object('ok', false, 'reason', 'body_required', 'persisted', false);
  end if;
  if length(v_body) > 200000 then
    return jsonb_build_object('ok', false, 'reason', 'body_too_long', 'persisted', false);
  end if;
  v_hash := public._sp_seller_commission_terms_content_hash(v_body);

  select * into v_doc
  from public.sales_partner_seller_commission_terms_documents d
  where d.organization_id = v_org
    and d.program_id = v_program
    and d.document_key = 'seller_commission_terms'
  for update;

  if not found then
    insert into public.sales_partner_seller_commission_terms_documents (
      organization_id, program_id, document_key, title, source_locale, status
    ) values (
      v_org, v_program, 'seller_commission_terms', v_title, v_locale, 'draft'
    )
    returning * into v_doc;
    v_is_source := true;
    v_version_number := 1;
  else
    v_is_source := (v_doc.source_locale = v_locale)
      or (v_doc.current_published_version_number is null and v_doc.source_locale = v_locale);

    -- Update only this locale's open draft when present — never touch other locales.
    select * into v_ver
    from public.sales_partner_seller_commission_terms_versions
    where document_id = v_doc.id
      and locale = v_locale
      and status = 'draft'
    for update;

    if found then
      update public.sales_partner_seller_commission_terms_versions
      set title = v_title,
          body_html_sanitized = v_body,
          content_hash = v_hash
      where id = v_ver.id
      returning * into v_ver;

      update public.sales_partner_seller_commission_terms_documents
      set title = case when v_doc.source_locale = v_locale then v_title else title end,
          updated_at = timezone('utc', now())
      where id = v_doc.id;

      return jsonb_build_object(
        'ok', true,
        'persisted', true,
        'document_id', v_doc.id,
        'version_id', v_ver.id,
        'version_number', v_ver.version_number,
        'locale', v_ver.locale,
        'content_hash', v_ver.content_hash,
        'status', 'draft'
      );
    end if;

    if p_target_version_number is not null
       and v_doc.current_published_version_number is not null
       and p_target_version_number = v_doc.current_published_version_number
       and not exists (
         select 1 from public.sales_partner_seller_commission_terms_versions x
         where x.document_id = v_doc.id
           and x.version_number = p_target_version_number
           and x.locale = v_locale
           and x.status = 'published'
       ) then
      -- Translation draft of the currently published version.
      v_version_number := p_target_version_number;
    elsif v_doc.current_published_version_number is not null
          and v_doc.source_locale <> v_locale
          and not exists (
            select 1 from public.sales_partner_seller_commission_terms_versions x
            where x.document_id = v_doc.id
              and x.version_number = v_doc.current_published_version_number
              and x.locale = v_locale
              and x.status = 'published'
          ) then
      v_version_number := v_doc.current_published_version_number;
    else
      -- New material draft version for this locale (source or subsequent revision).
      v_version_number := coalesce(v_doc.current_published_version_number, 0) + 1;
    end if;
  end if;

  insert into public.sales_partner_seller_commission_terms_versions (
    document_id, organization_id, program_id, version_number, locale, title,
    body_html_sanitized, content_hash, status, created_by_auth_user_id
  ) values (
    v_doc.id, v_org, v_program, v_version_number, v_locale, v_title,
    v_body, v_hash, 'draft', auth.uid()
  )
  returning * into v_ver;

  update public.sales_partner_seller_commission_terms_documents
  set title = case when v_doc.source_locale = v_locale or v_is_source then v_title else title end,
      source_locale = case when v_doc.current_published_version_number is null then v_locale else source_locale end,
      updated_at = timezone('utc', now()),
      status = case when status = 'published' then 'published' else 'draft' end
  where id = v_doc.id;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'document_id', v_doc.id,
    'version_id', v_ver.id,
    'version_number', v_ver.version_number,
    'locale', v_ver.locale,
    'content_hash', v_ver.content_hash,
    'status', 'draft'
  );
end;
$function$;

-- ---------------------------------------------------------------------------
-- Publish one locale draft → immutable published row (other locales untouched)
-- ---------------------------------------------------------------------------
drop function if exists public.publish_sales_partner_seller_commission_terms(text, boolean, text);

create or replace function public.publish_sales_partner_seller_commission_terms(
  p_idempotency_key text,
  p_confirmation boolean default false,
  p_program_key text default 'tenant_commercial',
  p_locale text default null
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
  v_locale text;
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

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'draft_required', 'persisted', false);
  end if;

  v_locale := coalesce(
    nullif(lower(trim(coalesce(p_locale, ''))), ''),
    v_doc.source_locale
  );

  select * into v_draft
  from public.sales_partner_seller_commission_terms_versions
  where document_id = v_doc.id
    and locale = v_locale
    and status = 'draft'
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'draft_required', 'persisted', false);
  end if;

  -- Re-sanitize + re-hash at publish (immutable snapshot authority).
  v_draft.body_html_sanitized := public._sp_seller_commission_terms_sanitize_html(v_draft.body_html_sanitized);
  v_draft.content_hash := public._sp_seller_commission_terms_content_hash(v_draft.body_html_sanitized);

  update public.sales_partner_seller_commission_terms_versions
  set body_html_sanitized = v_draft.body_html_sanitized,
      content_hash = v_draft.content_hash,
      status = 'published',
      published_at = v_now,
      effective_at = v_now,
      published_by_auth_user_id = auth.uid()
  where id = v_draft.id
  returning * into v_draft;

  update public.sales_partner_seller_commission_terms_documents
  set status = 'published',
      current_published_version_number = v_draft.version_number,
      current_published_version_id = case
        when v_draft.locale = source_locale or current_published_version_id is null
          then v_draft.id
        when current_published_version_number is distinct from v_draft.version_number
          then v_draft.id
        else current_published_version_id
      end,
      source_locale = case
        when current_published_version_number is null then v_draft.locale
        else source_locale
      end,
      title = case when v_draft.locale = source_locale then v_draft.title else title end,
      updated_at = v_now
  where id = v_doc.id;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'document_id', v_doc.id,
    'version_id', v_draft.id,
    'version_number', v_draft.version_number,
    'locale', v_draft.locale,
    'content_hash', v_draft.content_hash,
    'status', 'published',
    'published_at', v_draft.published_at
  );
end;
$function$;

-- ---------------------------------------------------------------------------
-- Public published terms (never drafts)
-- ---------------------------------------------------------------------------
create or replace function public.get_public_sales_partner_seller_commission_terms(
  p_slug text,
  p_locale text default null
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
  v_locale text := lower(trim(coalesce(p_locale, '')));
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
    v_landing.program_id,
    nullif(v_locale, '')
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

-- ---------------------------------------------------------------------------
-- Authorized seller: current + accepted + history + reacceptance flag
-- ---------------------------------------------------------------------------
create or replace function public.get_seller_sales_partner_commission_terms(
  p_organization_id uuid,
  p_program_id uuid default null,
  p_locale text default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid := p_organization_id;
  v_program uuid;
  v_pub public.sales_partner_seller_commission_terms_versions%rowtype;
  v_accepted public.sales_partner_seller_commission_terms_acceptances%rowtype;
  v_accepted_ver public.sales_partner_seller_commission_terms_versions%rowtype;
  v_history jsonb := '[]'::jsonb;
  v_reaccept boolean := false;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if v_org is null then
    return jsonb_build_object('ok', false, 'reason', 'organization_required');
  end if;

  if p_program_id is null then
    select p.id into v_program
    from public.sales_partner_programs p
    join public.sales_partner_program_memberships m on m.program_id = p.id
    where p.owner_tenant_id = v_org
      and p.kind = 'tenant_commercial'
      and m.seller_user_id = auth.uid()
      and m.role = 'seller'
      and m.status = 'active'
    limit 1;
  else
    v_program := p_program_id;
  end if;

  if v_program is null then
    return jsonb_build_object('ok', false, 'reason', 'program_not_found');
  end if;

  perform public._sp_seller_commission_terms_assert_membership(v_org, v_program);

  v_pub := public._sp_seller_commission_terms_published(
    v_org,
    v_program,
    nullif(lower(trim(coalesce(p_locale, ''))), '')
  );

  select * into v_accepted
  from public.sales_partner_seller_commission_terms_acceptances a
  where a.organization_id = v_org
    and a.program_id = v_program
    and a.seller_user_id = auth.uid()
  order by a.accepted_at desc
  limit 1;

  if found then
    select * into v_accepted_ver
    from public.sales_partner_seller_commission_terms_versions
    where id = v_accepted.version_id;
  end if;

  -- Material reacceptance only when the published version_number advances.
  -- Switching display locale within the same agreement version must not force reaccept.
  if v_pub.id is not null then
    v_reaccept := (
      v_accepted.id is null
      or v_accepted.version_number is distinct from v_pub.version_number
    );
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'version_id', v.id,
      'version_number', v.version_number,
      'locale', v.locale,
      'title', v.title,
      'published_at', v.published_at,
      'accepted_at', a.accepted_at,
      'acceptance_action', a.acceptance_action
    ) order by v.version_number desc, a.accepted_at desc nulls last
  ), '[]'::jsonb)
  into v_history
  from public.sales_partner_seller_commission_terms_versions v
  left join public.sales_partner_seller_commission_terms_acceptances a
    on a.version_id = v.id
   and a.seller_user_id = auth.uid()
   and a.organization_id = v_org
   and a.program_id = v_program
  where v.organization_id = v_org
    and v.program_id = v_program
    and v.status = 'published'
    and (
      a.id is not null
      or (
        v.version_number = (
          select d.current_published_version_number
          from public.sales_partner_seller_commission_terms_documents d
          where d.organization_id = v_org
            and d.program_id = v_program
            and d.document_key = 'seller_commission_terms'
          limit 1
        )
      )
    );

  return jsonb_build_object(
    'ok', true,
    'organization_id', v_org,
    'program_id', v_program,
    'current', public._sp_seller_terms_version_json(v_pub),
    'accepted', case when v_accepted_ver.id is null then null else jsonb_build_object(
      'version_id', v_accepted_ver.id,
      'version_number', v_accepted_ver.version_number,
      'locale', v_accepted.accepted_locale,
      'title', v_accepted_ver.title,
      'body_html_sanitized', v_accepted_ver.body_html_sanitized,
      'content_hash', v_accepted.content_hash,
      'accepted_at', v_accepted.accepted_at,
      'acceptance_action', v_accepted.acceptance_action
    ) end,
    'reacceptance_required', v_reaccept,
    'history', v_history
  );
end;
$function$;

create or replace function public.reaccept_seller_sales_partner_commission_terms(
  p_organization_id uuid,
  p_program_id uuid,
  p_terms_accepted boolean,
  p_accepted_terms_version_id uuid,
  p_accepted_terms_version_number integer,
  p_accepted_terms_locale text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_pub public.sales_partner_seller_commission_terms_versions%rowtype;
  v_doc public.sales_partner_seller_commission_terms_documents%rowtype;
  v_locale text;
  v_row public.sales_partner_seller_commission_terms_acceptances%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if p_terms_accepted is not true then
    return jsonb_build_object('ok', false, 'reason', 'consent_required', 'persisted', false);
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required', 'persisted', false);
  end if;

  perform public._sp_seller_commission_terms_assert_membership(p_organization_id, p_program_id);

  select * into v_doc
  from public.sales_partner_seller_commission_terms_documents d
  where d.organization_id = p_organization_id
    and d.program_id = p_program_id
    and d.document_key = 'seller_commission_terms'
  for update;

  if not found or v_doc.current_published_version_number is null then
    return jsonb_build_object('ok', false, 'reason', 'terms_missing', 'persisted', false);
  end if;

  begin
    v_locale := public._sp_seller_commission_terms_assert_locale(p_accepted_terms_locale);
  exception
    when others then
      return jsonb_build_object('ok', false, 'reason', 'locale_required', 'persisted', false);
  end;

  select * into v_pub
  from public.sales_partner_seller_commission_terms_versions v
  where v.document_id = v_doc.id
    and v.version_number = v_doc.current_published_version_number
    and v.locale = v_locale
    and v.status = 'published'
  for share;

  if not found then
    v_pub := public._sp_seller_commission_terms_published(p_organization_id, p_program_id, v_locale);
  end if;

  if v_pub.id is null then
    return jsonb_build_object('ok', false, 'reason', 'terms_missing', 'persisted', false);
  end if;

  if p_accepted_terms_version_id is distinct from v_pub.id
     or p_accepted_terms_version_number is distinct from v_pub.version_number then
    return jsonb_build_object('ok', false, 'reason', 'stale_or_invalid_version', 'persisted', false);
  end if;

  insert into public.sales_partner_seller_commission_terms_acceptances (
    organization_id,
    program_id,
    seller_user_id,
    applicant_identity,
    version_id,
    version_number,
    content_hash,
    accepted_locale,
    acceptance_action
  ) values (
    p_organization_id,
    p_program_id,
    auth.uid(),
    auth.uid()::text,
    v_pub.id,
    v_pub.version_number,
    v_pub.content_hash,
    v_pub.locale,
    'reaccept'
  )
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'acceptance_id', v_row.id,
    'version_id', v_pub.id,
    'version_number', v_pub.version_number,
    'content_hash', v_pub.content_hash,
    'accepted_at', v_row.accepted_at
  );
end;
$function$;

revoke all on function public._sp_seller_commission_terms_sanitize_html(text) from public, anon, authenticated;
revoke all on function public._sp_seller_commission_terms_content_hash(text) from public, anon, authenticated;
revoke all on function public._sp_seller_commission_terms_assert_locale(text) from public, anon, authenticated;
revoke all on function public._sp_seller_commission_terms_published(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public._sp_seller_commission_terms_assert_membership(uuid, uuid) from public, anon, authenticated;
revoke all on function public.get_sales_partner_seller_commission_terms(text, text) from public, anon, authenticated;
revoke all on function public.save_sales_partner_seller_commission_terms_draft(text, text, text, text, text, integer) from public, anon, authenticated;
revoke all on function public.publish_sales_partner_seller_commission_terms(text, boolean, text, text) from public, anon, authenticated;
revoke all on function public.get_public_sales_partner_seller_commission_terms(text, text) from public, anon, authenticated;
revoke all on function public.get_seller_sales_partner_commission_terms(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.reaccept_seller_sales_partner_commission_terms(uuid, uuid, boolean, uuid, integer, text, text) from public, anon, authenticated;

-- Drop legacy signatures if present from prior candidate.
drop function if exists public.get_sales_partner_seller_commission_terms(text);
drop function if exists public.get_public_sales_partner_seller_commission_terms(text);
drop function if exists public._sp_seller_commission_terms_published(uuid, uuid);

grant execute on function public.get_sales_partner_seller_commission_terms(text, text) to authenticated;
grant execute on function public.save_sales_partner_seller_commission_terms_draft(text, text, text, text, text, integer) to authenticated;
grant execute on function public.publish_sales_partner_seller_commission_terms(text, boolean, text, text) to authenticated;
grant execute on function public.get_public_sales_partner_seller_commission_terms(text, text) to anon, authenticated;
grant execute on function public.get_seller_sales_partner_commission_terms(uuid, uuid, text) to authenticated;
grant execute on function public.reaccept_seller_sales_partner_commission_terms(uuid, uuid, boolean, uuid, integer, text, text) to authenticated;

commit;
