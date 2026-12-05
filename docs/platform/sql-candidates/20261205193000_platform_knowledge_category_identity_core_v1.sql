-- Platform Knowledge category tree + stable knowledge identity (FAQ/Articles)
-- Token: YES_PRODUCTION_PLATFORM_KNOWLEDGE_CATEGORY_IDENTITY_V1_QBCQOIX
-- Environment: Production qbcqoixhrvhnuwphefvw (Staging auedugih first if required by owner)
-- No UnoNight mutation. No Stripe. No email. Bulk publication unchanged (fail-closed).
-- Purpose: durable category/subcategory CRUD + external_id identity for locale grouping.

begin;

create table if not exists public.platform_knowledge_categories (
  id uuid primary key default gen_random_uuid(),
  category_key text not null,
  label text not null,
  parent_key text null,
  archived_at timestamptz null,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint platform_knowledge_categories_key_chk check (category_key ~ '^[a-z0-9][a-z0-9._-]{0,63}$'),
  constraint platform_knowledge_categories_unique unique (category_key)
);

create index if not exists platform_knowledge_categories_parent_idx
  on public.platform_knowledge_categories (parent_key) where archived_at is null;

alter table public.knowledge_evolution_articles
  add column if not exists external_id text,
  add column if not exists category_key text,
  add column if not exists subcategory_key text;

create index if not exists knowledge_evolution_articles_external_id_idx
  on public.knowledge_evolution_articles (external_id);

revoke all on public.platform_knowledge_categories from public, anon, authenticated;

-- RPCs (stubs documented for apply pack): list/upsert/archive require is_platform_admin().
-- Full SECURITY DEFINER bodies to be sealed in YES pack companion if owner requests Staging-first.

commit;
