-- AIPIFY GLOBAL LANGUAGE CENTER V1 — durable persistence (Staging candidate)
-- Environment intended: Staging auedugihkduoaikfusqe (owner YES required before apply)
-- SQL_APPLY=NO until exact owner YES token
--
-- Authoritative locale codes remain TypeScript:
--   lib/i18n/config.ts · lib/i18n/customer-active-locale-registry.ts · lib/global-language-center/locale-registry.ts
-- This SQL stores durable metadata, translation units, published versions, and audit history.
-- FORBIDDEN: create table aipify_locale_registry (or any competing enablement registry).
-- Knowledge identity: reuse Agent 5 external_id on knowledge_evolution_articles — do NOT invent a parallel FAQ family here.
-- No Stripe · no email send · no GSC writes · no Production fixtures · no UnoNight mutation.

begin;

-- ---------------------------------------------------------------------------
-- Language metadata overlay (not a competing registry)
-- ---------------------------------------------------------------------------
create table if not exists public.platform_language_definitions (
  locale_id text primary key,
  bcp47 text not null,
  display_name text not null,
  native_name text not null,
  direction text not null default 'ltr'
    check (direction in ('ltr', 'rtl')),
  fallback_locale_id text not null default 'en',
  status text not null default 'draft'
    check (status in (
      'draft',
      'translation_in_progress',
      'ready_for_review',
      'published',
      'disabled',
      'archived'
    )),
  customer_active boolean not null default false,
  public_enabled boolean not null default false,
  companion_product_name text not null default 'Buddy'
    check (companion_product_name in ('Kompis', 'Buddy')),
  flag_src text null,
  flag_emoji text null,
  source text not null default 'metadata'
    check (source in ('bootstrap', 'metadata')),
  sort_order integer not null default 900,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid null,
  updated_by uuid null,
  constraint platform_language_definitions_locale_format_chk
    check (locale_id ~ '^[a-z]{2,3}(-[a-z0-9]{2,8})*$'),
  constraint platform_language_definitions_bcp47_format_chk
    check (bcp47 ~ '^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$')
);

create index if not exists platform_language_definitions_status_idx
  on public.platform_language_definitions (status, sort_order);

-- ---------------------------------------------------------------------------
-- Markets (URL slug ≠ locale id)
-- ---------------------------------------------------------------------------
create table if not exists public.platform_language_markets (
  market_id text primary key,
  country_code text null,
  primary_locale_id text not null references public.platform_language_definitions (locale_id),
  url_prefix text not null,
  proposed_url_prefix text null,
  canonical_indexed boolean not null default false,
  region_label text not null,
  timezone text not null default 'UTC',
  currency_code text not null default 'USD',
  publish_status text not null default 'draft'
    check (publish_status in (
      'draft',
      'translation_in_progress',
      'ready_for_review',
      'published',
      'disabled',
      'archived'
    )),
  flag_src text null,
  flag_emoji text null,
  sort_order integer not null default 900,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint platform_language_markets_prefix_chk
    check (url_prefix ~ '^[a-z0-9-]{1,16}$'),
  constraint platform_language_markets_url_prefix_uidx unique (url_prefix)
);

create index if not exists platform_language_markets_locale_idx
  on public.platform_language_markets (primary_locale_id);

-- ---------------------------------------------------------------------------
-- Translation units (source hash / version tracking)
-- ---------------------------------------------------------------------------
create table if not exists public.platform_translation_units (
  id uuid primary key default gen_random_uuid(),
  object_family_id text not null,
  namespace text not null,
  key text not null,
  locale_id text not null references public.platform_language_definitions (locale_id),
  status text not null default 'missing'
    check (status in (
      'missing',
      'stale',
      'draft',
      'in_review',
      'approved',
      'published',
      'locked',
      'archived'
    )),
  source_locale_id text not null default 'en',
  source_version text not null,
  source_hash text not null,
  translated_version text null,
  translated_hash text null,
  body text null,
  locked boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid null,
  constraint platform_translation_units_family_locale_uidx
    unique (object_family_id, locale_id),
  constraint platform_translation_units_ns_key_locale_uidx
    unique (namespace, key, locale_id)
);

create index if not exists platform_translation_units_status_idx
  on public.platform_translation_units (locale_id, status);

-- ---------------------------------------------------------------------------
-- Published version snapshots (rollback-friendly; never hard-delete history)
-- ---------------------------------------------------------------------------
create table if not exists public.platform_translation_versions (
  id uuid primary key default gen_random_uuid(),
  object_family_id text not null,
  locale_id text not null references public.platform_language_definitions (locale_id),
  version_label text not null,
  source_version text not null,
  source_hash text not null,
  translated_hash text not null,
  body text not null,
  status text not null default 'published'
    check (status in ('approved', 'published', 'archived')),
  published_at timestamptz not null default now(),
  published_by uuid null,
  supersedes_id uuid null references public.platform_translation_versions (id),
  constraint platform_translation_versions_label_uidx
    unique (object_family_id, locale_id, version_label)
);

create index if not exists platform_translation_versions_family_idx
  on public.platform_translation_versions (object_family_id, locale_id, published_at desc);

-- ---------------------------------------------------------------------------
-- Audit / History tab
-- ---------------------------------------------------------------------------
create table if not exists public.platform_language_center_audit (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid null,
  action text not null,
  detail text not null,
  locale_id text null,
  cost_minor integer not null default 0,
  currency text not null default 'USD',
  context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists platform_language_center_audit_created_idx
  on public.platform_language_center_audit (created_at desc);

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
alter table public.platform_language_definitions enable row level security;
alter table public.platform_language_markets enable row level security;
alter table public.platform_translation_units enable row level security;
alter table public.platform_translation_versions enable row level security;
alter table public.platform_language_center_audit enable row level security;

revoke all on public.platform_language_definitions from public, anon, authenticated;
revoke all on public.platform_language_markets from public, anon, authenticated;
revoke all on public.platform_translation_units from public, anon, authenticated;
revoke all on public.platform_translation_versions from public, anon, authenticated;
revoke all on public.platform_language_center_audit from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Helpers / RPCs
-- ---------------------------------------------------------------------------
create or replace function public._plc_require_platform_admin()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;
  if not public.is_platform_admin() then
    raise exception 'Forbidden';
  end if;
  return v_uid;
end;
$$;

revoke all on function public._plc_require_platform_admin() from public, anon, authenticated;

create or replace function public._plc_log_audit(
  p_actor uuid,
  p_action text,
  p_detail text,
  p_locale_id text default null,
  p_cost_minor integer default 0,
  p_context jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into public.platform_language_center_audit (
    actor_user_id, action, detail, locale_id, cost_minor, context
  ) values (
    p_actor, p_action, p_detail, p_locale_id, coalesce(p_cost_minor, 0), coalesce(p_context, '{}'::jsonb)
  )
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public._plc_log_audit(uuid, text, text, text, integer, jsonb) from public, anon, authenticated;

create or replace function public.upsert_platform_language_definition(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := public._plc_require_platform_admin();
  v_locale text := lower(trim(coalesce(p_payload->>'locale_id', p_payload->>'id', '')));
  v_row public.platform_language_definitions%rowtype;
begin
  if v_locale is null or v_locale = '' then
    raise exception 'locale_id_required';
  end if;
  if coalesce(trim(p_payload->>'display_name'), '') = '' then
    raise exception 'display_name_required';
  end if;

  insert into public.platform_language_definitions as d (
    locale_id,
    bcp47,
    display_name,
    native_name,
    direction,
    fallback_locale_id,
    status,
    customer_active,
    public_enabled,
    companion_product_name,
    flag_src,
    flag_emoji,
    source,
    sort_order,
    created_by,
    updated_by
  ) values (
    v_locale,
    coalesce(nullif(trim(p_payload->>'bcp47'), ''), v_locale),
    trim(p_payload->>'display_name'),
    coalesce(nullif(trim(p_payload->>'native_name'), ''), trim(p_payload->>'display_name')),
    case when p_payload->>'direction' = 'rtl' then 'rtl' else 'ltr' end,
    coalesce(nullif(trim(p_payload->>'fallback_locale_id'), ''), 'en'),
    coalesce(nullif(trim(p_payload->>'status'), ''), 'draft'),
    coalesce((p_payload->>'customer_active')::boolean, false),
    coalesce((p_payload->>'public_enabled')::boolean, false),
    case
      when v_locale in ('no', 'sv', 'da') then 'Kompis'
      else 'Buddy'
    end,
    nullif(trim(p_payload->>'flag_src'), ''),
    nullif(trim(p_payload->>'flag_emoji'), ''),
    coalesce(nullif(trim(p_payload->>'source'), ''), 'metadata'),
    coalesce((p_payload->>'sort_order')::integer, 900),
    v_uid,
    v_uid
  )
  on conflict (locale_id) do update set
    bcp47 = excluded.bcp47,
    display_name = excluded.display_name,
    native_name = excluded.native_name,
    direction = excluded.direction,
    fallback_locale_id = excluded.fallback_locale_id,
    status = excluded.status,
    customer_active = excluded.customer_active,
    public_enabled = excluded.public_enabled,
    companion_product_name = excluded.companion_product_name,
    flag_src = excluded.flag_src,
    flag_emoji = excluded.flag_emoji,
    sort_order = excluded.sort_order,
    updated_at = now(),
    updated_by = v_uid
  returning * into v_row;

  perform public._plc_log_audit(
    v_uid,
    'draft_locale_upserted',
    format('%s (%s) status=%s', v_row.display_name, v_row.locale_id, v_row.status),
    v_row.locale_id,
    0,
    jsonb_build_object('locale_id', v_row.locale_id, 'status', v_row.status)
  );

  return jsonb_build_object(
    'ok', true,
    'locale_id', v_row.locale_id,
    'status', v_row.status,
    'bcp47', v_row.bcp47,
    'display_name', v_row.display_name,
    'native_name', v_row.native_name,
    'companion_product_name', v_row.companion_product_name
  );
end;
$$;

revoke all on function public.upsert_platform_language_definition(jsonb) from public, anon;
grant execute on function public.upsert_platform_language_definition(jsonb) to authenticated;

create or replace function public.upsert_platform_translation_unit(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := public._plc_require_platform_admin();
  v_id uuid;
  v_family text := trim(coalesce(p_payload->>'object_family_id', ''));
  v_locale text := lower(trim(coalesce(p_payload->>'locale_id', '')));
begin
  if v_family = '' or v_locale = '' then
    raise exception 'family_and_locale_required';
  end if;
  if not exists (select 1 from public.platform_language_definitions d where d.locale_id = v_locale) then
    raise exception 'locale_not_registered_in_language_center';
  end if;

  insert into public.platform_translation_units as u (
    object_family_id,
    namespace,
    key,
    locale_id,
    status,
    source_locale_id,
    source_version,
    source_hash,
    translated_version,
    translated_hash,
    body,
    locked,
    updated_by
  ) values (
    v_family,
    trim(coalesce(p_payload->>'namespace', 'ui')),
    trim(coalesce(p_payload->>'key', v_family)),
    v_locale,
    coalesce(nullif(trim(p_payload->>'status'), ''), 'draft'),
    coalesce(nullif(trim(p_payload->>'source_locale_id'), ''), 'en'),
    trim(coalesce(p_payload->>'source_version', '1')),
    trim(coalesce(p_payload->>'source_hash', '')),
    nullif(trim(p_payload->>'translated_version'), ''),
    nullif(trim(p_payload->>'translated_hash'), ''),
    p_payload->>'body',
    coalesce((p_payload->>'locked')::boolean, false),
    v_uid
  )
  on conflict (object_family_id, locale_id) do update set
    namespace = excluded.namespace,
    key = excluded.key,
    status = case when platform_translation_units.locked then platform_translation_units.status else excluded.status end,
    source_locale_id = excluded.source_locale_id,
    source_version = excluded.source_version,
    source_hash = excluded.source_hash,
    translated_version = case when platform_translation_units.locked then platform_translation_units.translated_version else excluded.translated_version end,
    translated_hash = case when platform_translation_units.locked then platform_translation_units.translated_hash else excluded.translated_hash end,
    body = case when platform_translation_units.locked then platform_translation_units.body else excluded.body end,
    locked = platform_translation_units.locked or excluded.locked,
    updated_at = now(),
    updated_by = v_uid
  returning id into v_id;

  perform public._plc_log_audit(
    v_uid,
    'translation_unit_upserted',
    format('family=%s locale=%s', v_family, v_locale),
    v_locale,
    0,
    jsonb_build_object('object_family_id', v_family, 'unit_id', v_id)
  );

  return jsonb_build_object('ok', true, 'id', v_id, 'object_family_id', v_family, 'locale_id', v_locale);
end;
$$;

revoke all on function public.upsert_platform_translation_unit(jsonb) from public, anon;
grant execute on function public.upsert_platform_translation_unit(jsonb) to authenticated;

create or replace function public.publish_platform_translation_version(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := public._plc_require_platform_admin();
  v_family text := trim(coalesce(p_payload->>'object_family_id', ''));
  v_locale text := lower(trim(coalesce(p_payload->>'locale_id', '')));
  v_label text := trim(coalesce(p_payload->>'version_label', ''));
  v_body text := coalesce(p_payload->>'body', '');
  v_id uuid;
  v_prev uuid;
begin
  if v_family = '' or v_locale = '' or v_label = '' or v_body = '' then
    raise exception 'publish_fields_required';
  end if;

  select id into v_prev
  from public.platform_translation_versions
  where object_family_id = v_family
    and locale_id = v_locale
    and status = 'published'
  order by published_at desc
  limit 1;

  insert into public.platform_translation_versions (
    object_family_id,
    locale_id,
    version_label,
    source_version,
    source_hash,
    translated_hash,
    body,
    status,
    published_by,
    supersedes_id
  ) values (
    v_family,
    v_locale,
    v_label,
    trim(coalesce(p_payload->>'source_version', '1')),
    trim(coalesce(p_payload->>'source_hash', '')),
    trim(coalesce(p_payload->>'translated_hash', md5(v_body))),
    v_body,
    'published',
    v_uid,
    v_prev
  )
  returning id into v_id;

  update public.platform_translation_units
  set status = 'published',
      translated_version = v_label,
      translated_hash = trim(coalesce(p_payload->>'translated_hash', md5(v_body))),
      body = v_body,
      updated_at = now(),
      updated_by = v_uid
  where object_family_id = v_family
    and locale_id = v_locale
    and locked = false;

  perform public._plc_log_audit(
    v_uid,
    'translation_version_published',
    format('family=%s locale=%s version=%s', v_family, v_locale, v_label),
    v_locale,
    0,
    jsonb_build_object('version_id', v_id, 'supersedes_id', v_prev)
  );

  return jsonb_build_object('ok', true, 'version_id', v_id, 'supersedes_id', v_prev);
end;
$$;

revoke all on function public.publish_platform_translation_version(jsonb) from public, anon;
grant execute on function public.publish_platform_translation_version(jsonb) to authenticated;

create or replace function public.get_platform_language_center_bundle()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := public._plc_require_platform_admin();
begin
  return jsonb_build_object(
    'generated_at', now(),
    'actor_user_id', v_uid,
    'competing_sql_locale_registry_forbidden', true,
    'authoritative_locale_modules', jsonb_build_array(
      'lib/i18n/config.ts',
      'lib/i18n/customer-active-locale-registry.ts',
      'lib/global-language-center/locale-registry.ts'
    ),
    'knowledge_identity_field', 'external_id',
    'languages', coalesce((
      select jsonb_agg(to_jsonb(d) order by d.sort_order, d.locale_id)
      from public.platform_language_definitions d
    ), '[]'::jsonb),
    'markets', coalesce((
      select jsonb_agg(to_jsonb(m) order by m.sort_order, m.market_id)
      from public.platform_language_markets m
    ), '[]'::jsonb),
    'translation_units', coalesce((
      select jsonb_agg(to_jsonb(u) order by u.updated_at desc)
      from (
        select * from public.platform_translation_units order by updated_at desc limit 200
      ) u
    ), '[]'::jsonb),
    'history', coalesce((
      select jsonb_agg(to_jsonb(a) order by a.created_at desc)
      from (
        select * from public.platform_language_center_audit order by created_at desc limit 50
      ) a
    ), '[]'::jsonb),
    'gates', jsonb_build_object(
      'paid_translation_allowed', false,
      'gsc_writes_allowed', false,
      'canonical_migration_allowed', false,
      'email_send_allowed', false
    )
  );
end;
$$;

revoke all on function public.get_platform_language_center_bundle() from public, anon;
grant execute on function public.get_platform_language_center_bundle() to authenticated;

commit;
