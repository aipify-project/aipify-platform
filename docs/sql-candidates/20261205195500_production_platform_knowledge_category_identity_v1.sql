-- Production candidate — platform knowledge category tree + locale-aware knowledge identity
-- Token: YES_PRODUCTION_PLATFORM_KNOWLEDGE_CATEGORY_IDENTITY_V1_QBCQOIX
-- Environment: qbcqoixhrvhnuwphefvw ONLY after Staging PASS
-- Prerequisite: Staging YES applied + acceptance CSV A/B PASS on auedugihkduoaikfusqe
-- Forbidden: Staging writes with this token · Stripe · email · UnoNight FAQ mutation · bulk publish
-- Locale enablement remains Agent 3 Global Language Center / TS registries (no competing SQL locale registry).
-- SQL stores BCP47 tags, widens legacy KE localization CHECK, and persists audiences text[] on import.
-- Derived from Staging apply af97295e… with audiences persistence fix proven on Staging.

begin;

-- ---------------------------------------------------------------------------
-- 0) Guard helpers
-- ---------------------------------------------------------------------------
create or replace function public._pkci_require_platform_admin()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if to_regprocedure('public._kel278_require_platform_admin()') is not null then
    execute 'select public._kel278_require_platform_admin()';
    return;
  end if;
  if coalesce(public.is_platform_admin(), false) is not true then
    raise exception 'forbidden: platform_admin required';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1) Durable category / subcategory tree
-- ---------------------------------------------------------------------------
create table if not exists public.platform_knowledge_categories (
  id uuid primary key default gen_random_uuid(),
  category_key text not null,
  label text not null,
  parent_key text null,
  archived_at timestamptz null,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint platform_knowledge_categories_key_chk
    check (category_key ~ '^[a-z0-9][a-z0-9._-]{0,63}$'),
  constraint platform_knowledge_categories_unique unique (category_key)
);

create index if not exists platform_knowledge_categories_parent_idx
  on public.platform_knowledge_categories (parent_key)
  where archived_at is null;

alter table public.platform_knowledge_categories
  drop constraint if exists platform_knowledge_categories_parent_fkey;

alter table public.platform_knowledge_categories
  add constraint platform_knowledge_categories_parent_fkey
  foreign key (parent_key) references public.platform_knowledge_categories (category_key)
  on update cascade on delete restrict;

revoke all on public.platform_knowledge_categories from public, anon, authenticated;

-- Bootstrap roots + acceptance-test subcategories (idempotent)
insert into public.platform_knowledge_categories (category_key, label, parent_key, sort_order)
values
  ('general', 'General', null, 10),
  ('install', 'Install', null, 20),
  ('subscription', 'Subscription', null, 30),
  ('team', 'Team', null, 40),
  ('support', 'Support', null, 50),
  ('onboarding', 'Onboarding', null, 60),
  ('academy', 'Academy', null, 70),
  ('billing', 'Billing', null, 80),
  ('security', 'Security', null, 90)
on conflict (category_key) do update
set label = excluded.label,
    parent_key = excluded.parent_key,
    sort_order = excluded.sort_order,
    updated_at = now(),
    archived_at = null;

insert into public.platform_knowledge_categories (category_key, label, parent_key, sort_order)
values
  ('wordpress', 'WordPress', 'install', 21),
  ('plans', 'Plans', 'subscription', 31),
  ('roles', 'Roles', 'team', 41),
  ('tickets', 'Tickets', 'support', 51),
  ('first-login', 'First login', 'onboarding', 61),
  ('mfa', 'MFA', 'security', 91)
on conflict (category_key) do update
set label = excluded.label,
    parent_key = excluded.parent_key,
    sort_order = excluded.sort_order,
    updated_at = now(),
    archived_at = null;

-- ---------------------------------------------------------------------------
-- 2) Knowledge identity columns on KE articles (additive; preserve existing rows)
-- ---------------------------------------------------------------------------
alter table public.knowledge_evolution_articles
  add column if not exists external_id text,
  add column if not exists category_key text,
  add column if not exists subcategory_key text,
  add column if not exists locale text,
  add column if not exists ownership_scope text;

update public.knowledge_evolution_articles
set ownership_scope = 'aipify_internal'
where ownership_scope is null;

alter table public.knowledge_evolution_articles
  alter column ownership_scope set default 'aipify_internal';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'knowledge_evolution_articles_ownership_chk'
  ) then
    alter table public.knowledge_evolution_articles
      add constraint knowledge_evolution_articles_ownership_chk
      check (ownership_scope = 'aipify_internal');
  end if;
end $$;

-- Locale-aware duplicate prevention (draft/published share identity; archived excluded)
create unique index if not exists knowledge_evolution_articles_external_locale_uidx
  on public.knowledge_evolution_articles (lower(external_id), lower(locale))
  where external_id is not null
    and locale is not null
    and workflow_status is distinct from 'archived';

create index if not exists knowledge_evolution_articles_external_id_idx
  on public.knowledge_evolution_articles (external_id);

create index if not exists knowledge_evolution_articles_category_idx
  on public.knowledge_evolution_articles (category_key, subcategory_key);

-- Widen legacy localization locale CHECK for Agent 3 active registry (no competing registry table)
do $$
declare
  v_con text;
begin
  select c.conname into v_con
  from pg_constraint c
  join pg_class t on t.oid = c.conrelid
  join pg_namespace n on n.oid = t.relnamespace
  where n.nspname = 'public'
    and t.relname = 'knowledge_evolution_localizations'
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) ilike '%locale%';
  if v_con is not null then
    execute format('alter table public.knowledge_evolution_localizations drop constraint %I', v_con);
  end if;
  alter table public.knowledge_evolution_localizations
    add constraint knowledge_evolution_localizations_locale_bcp47_chk
    check (
      locale ~* '^[a-z]{2,3}(-[a-z]{4})?(-([a-z]{2}|[0-9]{3}))?(-([a-z0-9]{5,8}|[0-9][a-z0-9]{3}))*$'
    );
exception
  when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- 3) Category RPCs
-- ---------------------------------------------------------------------------
create or replace function public.list_platform_knowledge_categories(p_include_archived boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public._pkci_require_platform_admin();
  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'category_key', c.category_key,
        'label', c.label,
        'parent_key', c.parent_key,
        'archived', c.archived_at is not null,
        'sort_order', c.sort_order,
        'updated_at', c.updated_at
      )
      order by c.sort_order, c.category_key
    )
    from public.platform_knowledge_categories c
    where p_include_archived or c.archived_at is null
  ), '[]'::jsonb);
end;
$$;

create or replace function public.upsert_platform_knowledge_category(
  p_category_key text,
  p_label text,
  p_parent_key text default null,
  p_sort_order integer default 100
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text := lower(trim(coalesce(p_category_key, '')));
  v_label text := trim(coalesce(p_label, ''));
  v_parent text := nullif(lower(trim(coalesce(p_parent_key, ''))), '');
begin
  perform public._pkci_require_platform_admin();
  if v_key !~ '^[a-z0-9][a-z0-9._-]{0,63}$' then
    raise exception 'invalid_category_key';
  end if;
  if v_label = '' then
    raise exception 'label_required';
  end if;
  if v_parent is not null then
    if not exists (
      select 1 from public.platform_knowledge_categories
      where category_key = v_parent and parent_key is null and archived_at is null
    ) then
      raise exception 'invalid_parent_key';
    end if;
    if v_parent = v_key then
      raise exception 'parent_cannot_equal_key';
    end if;
  end if;

  insert into public.platform_knowledge_categories (
    category_key, label, parent_key, sort_order, archived_at, updated_at
  ) values (
    v_key, v_label, v_parent, coalesce(p_sort_order, 100), null, now()
  )
  on conflict (category_key) do update
  set label = excluded.label,
      parent_key = excluded.parent_key,
      sort_order = excluded.sort_order,
      archived_at = null,
      updated_at = now();

  return public.list_platform_knowledge_categories(false);
end;
$$;

create or replace function public.archive_platform_knowledge_category(p_category_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text := lower(trim(coalesce(p_category_key, '')));
begin
  perform public._pkci_require_platform_admin();
  if exists (
    select 1 from public.platform_knowledge_categories
    where parent_key = v_key and archived_at is null
  ) then
    raise exception 'archive_children_first';
  end if;
  update public.platform_knowledge_categories
  set archived_at = now(), updated_at = now()
  where category_key = v_key and archived_at is null;
  return public.list_platform_knowledge_categories(false);
end;
$$;

-- ---------------------------------------------------------------------------
-- 4) Draft import with identity + category validation (never auto-publish)
-- ---------------------------------------------------------------------------
create or replace function public.import_platform_knowledge_draft(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kind text := lower(coalesce(p_payload->>'kind', 'faq'));
  v_external text := lower(trim(coalesce(p_payload->>'external_id', '')));
  v_locale text := lower(trim(coalesce(p_payload->>'locale', '')));
  v_category text := lower(trim(coalesce(p_payload->>'category_key', '')));
  v_sub text := nullif(lower(trim(coalesce(p_payload->>'subcategory_key', ''))), '');
  v_title text := trim(coalesce(p_payload->>'title', p_payload->>'question', ''));
  v_body text := trim(coalesce(p_payload->>'body', p_payload->>'answer', ''));
  v_audiences text[] := coalesce(
    (select array_agg(distinct lower(trim(x))) filter (where lower(trim(x)) <> '')
     from jsonb_array_elements_text(coalesce(p_payload->'audience_keys', '[]'::jsonb)) as t(x)),
    '{}'::text[]
  );
  v_slug text;
  v_id uuid;
  v_existing uuid;
begin
  perform public._pkci_require_platform_admin();

  if v_kind not in ('faq', 'article') then
    raise exception 'invalid_kind';
  end if;
  if v_external = '' or v_locale = '' or v_category = '' or v_title = '' or v_body = '' then
    raise exception 'required_fields_missing';
  end if;
  if cardinality(v_audiences) = 0 then
    raise exception 'audience_keys_required';
  end if;
  if v_locale !~* '^[a-z]{2,3}(-[a-z]{4})?(-([a-z]{2}|[0-9]{3}))?(-([a-z0-9]{5,8}|[0-9][a-z0-9]{3}))*$' then
    raise exception 'invalid_locale_format';
  end if;
  -- Enablement is Agent 3 / APP registry responsibility; SQL rejects only malformed tags.

  if not exists (
    select 1 from public.platform_knowledge_categories
    where category_key = v_category and parent_key is null and archived_at is null
  ) then
    raise exception 'unknown_category';
  end if;
  if v_sub is not null and not exists (
    select 1 from public.platform_knowledge_categories
    where category_key = v_sub and parent_key = v_category and archived_at is null
  ) then
    raise exception 'unknown_subcategory';
  end if;

  select id into v_existing
  from public.knowledge_evolution_articles
  where lower(external_id) = v_external
    and lower(locale) = v_locale
    and workflow_status is distinct from 'archived'
  limit 1;

  if v_existing is not null then
    return jsonb_build_object(
      'ok', false,
      'code', 'duplicate_external_locale',
      'article_id', v_existing,
      'external_id', v_external,
      'locale', v_locale,
      'workflow_status', (
        select workflow_status from public.knowledge_evolution_articles where id = v_existing
      )
    );
  end if;

  v_slug := left(
    regexp_replace(
      lower(format('pkcsv-%s-%s-%s', v_kind, v_external, v_locale)),
      '[^a-z0-9._-]+', '-', 'g'
    ),
    180
  );

  insert into public.knowledge_evolution_articles (
    title, slug, source, workflow_status, owner, summary,
    external_id, category_key, subcategory_key, locale, ownership_scope, audiences
  ) values (
    v_title,
    v_slug,
    case when v_kind = 'faq' then 'faq_update' else 'internal_documentation' end,
    'draft',
    'aipify_internal',
    v_body,
    v_external,
    v_category,
    v_sub,
    v_locale,
    'aipify_internal',
    v_audiences
  )
  returning id into v_id;

  insert into public.knowledge_evolution_localizations (article_id, locale, translation_status)
  values (v_id, v_locale, 'complete')
  on conflict (article_id, locale) do update
  set translation_status = excluded.translation_status,
      updated_at = now();

  return jsonb_build_object(
    'ok', true,
    'article_id', v_id,
    'external_id', v_external,
    'locale', v_locale,
    'category_key', v_category,
    'subcategory_key', v_sub,
    'audiences', to_jsonb(v_audiences),
    'ownership_scope', 'aipify_internal',
    'workflow_status', 'draft'
  );
end;
$$;

revoke all on function public._pkci_require_platform_admin() from public, anon, authenticated;
revoke all on function public.list_platform_knowledge_categories(boolean) from public, anon;
revoke all on function public.upsert_platform_knowledge_category(text, text, text, integer) from public, anon;
revoke all on function public.archive_platform_knowledge_category(text) from public, anon;
revoke all on function public.import_platform_knowledge_draft(jsonb) from public, anon;

grant execute on function public.list_platform_knowledge_categories(boolean) to authenticated;
grant execute on function public.upsert_platform_knowledge_category(text, text, text, integer) to authenticated;
grant execute on function public.archive_platform_knowledge_category(text) to authenticated;
grant execute on function public.import_platform_knowledge_draft(jsonb) to authenticated;

commit;
