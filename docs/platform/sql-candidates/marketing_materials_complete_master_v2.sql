-- PREPARED_ONLY — do not apply in any environment without separate owner YES.
-- Agent 4 — Marketing Materials Complete Master V2 (additive on CSP sales materials).
-- V1 SHA d6d955… failed Staging apply (syntax: composite field on function call).
-- Zero objects left on Staging after abort. This V2 fixes mm_list_categories only.
--
-- PURPOSE
-- Extend csp_sales_materials for type/featured/status/email fields, categories,
-- per-seller favorites, and overview RPCs. Preserve existing publish/withdraw spine.
--
-- DEPENDENCIES (must already exist)
-- public.csp_sales_materials, public.csp_sales_material_versions,
-- public.csp_partner_profiles, public.is_platform_admin(),
-- public._csp_messages_partner_for_auth, public._csp_messages_portal_status_ok
--
-- OUT OF SCOPE
-- Storage bucket activation (see marketing_materials_storage_v1.sql).
-- Enterprise licensed programs (fail-closed in app until Agent 1 contract).
-- Automatic email sending.
--
-- SECURITY
-- Tables revoked from anon/authenticated; RLS forced.
-- Seller RPCs: published + portal status only.
-- Admin RPCs: is_platform_admin only.
-- No service_role grants to clients. No physical delete of history.

-- -----------------------------------------------------------------------------
-- 1) Additive columns on csp_sales_materials
-- -----------------------------------------------------------------------------
alter table public.csp_sales_materials
  add column if not exists material_type text
    check (material_type is null or material_type in ('banner', 'link', 'file', 'email'));

alter table public.csp_sales_materials
  add column if not exists featured boolean not null default false;

alter table public.csp_sales_materials
  add column if not exists lifecycle_status text
    check (lifecycle_status is null or lifecycle_status in ('draft', 'approved', 'published', 'withdrawn'));

alter table public.csp_sales_materials
  add column if not exists target_audience text;

alter table public.csp_sales_materials
  add column if not exists dimensions text;

alter table public.csp_sales_materials
  add column if not exists format_label text;

alter table public.csp_sales_materials
  add column if not exists email_subject text;

alter table public.csp_sales_materials
  add column if not exists email_body text;

alter table public.csp_sales_materials
  add column if not exists program_key text not null default 'aipify_partner_internal';

alter table public.csp_sales_materials
  add column if not exists category_key text;

-- Backfill lifecycle from published/withdrawn without inventing content.
update public.csp_sales_materials
set lifecycle_status = case
  when withdrawn_at is not null then 'withdrawn'
  when published = true then 'published'
  else 'draft'
end
where lifecycle_status is null;

-- -----------------------------------------------------------------------------
-- 2) Categories
-- -----------------------------------------------------------------------------
create table if not exists public.mm_material_categories (
  id uuid primary key default gen_random_uuid(),
  program_key text not null default 'aipify_partner_internal',
  category_key text not null,
  title text not null,
  sort_order integer not null default 100,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (program_key, category_key)
);

alter table public.mm_material_categories enable row level security;
alter table public.mm_material_categories force row level security;
revoke all on table public.mm_material_categories from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3) Favorites (per partner + material)
-- -----------------------------------------------------------------------------
create table if not exists public.mm_material_favorites (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.csp_partner_profiles(id) on delete cascade,
  material_id uuid not null references public.csp_sales_materials(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (partner_id, material_id)
);

alter table public.mm_material_favorites enable row level security;
alter table public.mm_material_favorites force row level security;
revoke all on table public.mm_material_favorites from public, anon, authenticated;

create index if not exists mm_material_favorites_partner_idx
  on public.mm_material_favorites (partner_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 4) Admin overview counts
-- -----------------------------------------------------------------------------
create or replace function public.mm_admin_overview_counts(
  p_program_key text default 'aipify_partner_internal'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_program text := coalesce(nullif(trim(p_program_key), ''), 'aipify_partner_internal');
begin
  if auth.uid() is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized');
  end if;
  if not coalesce(public.is_platform_admin(), false) then
    return jsonb_build_object('found', false, 'error', 'forbidden');
  end if;

  return jsonb_build_object(
    'found', true,
    'backend_ready', true,
    'program_key', v_program,
    'counts', jsonb_build_object(
      'banners', (
        select count(*)::int from public.csp_sales_materials m
        where m.program_key = v_program
          and coalesce(m.material_type, case
            when m.category in ('social', 'product_images', 'banners', 'banner') then 'banner'
            else null end) = 'banner'
      ),
      'links', (
        select count(*)::int from public.csp_sales_materials m
        where m.program_key = v_program
          and coalesce(m.material_type, case
            when m.category in ('link', 'links', 'landing') then 'link'
            else null end) = 'link'
      ),
      'files', (
        select count(*)::int from public.csp_sales_materials m
        where m.program_key = v_program
          and coalesce(m.material_type, case
            when m.category in ('pdf_sheets', 'logos', 'file', 'files') then 'file'
            else 'file' end) = 'file'
      ),
      'emails', (
        select count(*)::int from public.csp_sales_materials m
        where m.program_key = v_program
          and coalesce(m.material_type, case
            when m.category in ('email_templates', 'email', 'emails', 'signatures') then 'email'
            else null end) = 'email'
      )
    )
  );
end;
$$;

revoke all on function public.mm_admin_overview_counts(text) from public, anon;
grant execute on function public.mm_admin_overview_counts(text) to authenticated;

-- -----------------------------------------------------------------------------
-- 5) Seller favorites
-- -----------------------------------------------------------------------------
create or replace function public.mm_list_favorites()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_self public.csp_partner_profiles%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized');
  end if;
  v_self := public._csp_messages_partner_for_auth(v_uid);
  if v_self.id is null then
    return jsonb_build_object('found', false, 'error', 'partner_not_found');
  end if;
  if not public._csp_messages_portal_status_ok(v_self.status) then
    return jsonb_build_object('found', false, 'error', 'partner_not_active');
  end if;

  return jsonb_build_object(
    'found', true,
    'backend_ready', true,
    'material_ids', coalesce((
      select jsonb_agg(f.material_id order by f.created_at desc)
      from public.mm_material_favorites f
      join public.csp_sales_materials m on m.id = f.material_id
      where f.partner_id = v_self.id
        and m.published = true
        and m.withdrawn_at is null
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.mm_list_favorites() from public, anon;
grant execute on function public.mm_list_favorites() to authenticated;

create or replace function public.mm_toggle_favorite(
  p_material_id uuid,
  p_favorite boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_self public.csp_partner_profiles%rowtype;
  v_mat public.csp_sales_materials%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized');
  end if;
  v_self := public._csp_messages_partner_for_auth(v_uid);
  if v_self.id is null then
    return jsonb_build_object('found', false, 'error', 'partner_not_found');
  end if;
  if not public._csp_messages_portal_status_ok(v_self.status) then
    return jsonb_build_object('found', false, 'error', 'partner_not_active');
  end if;

  select * into v_mat from public.csp_sales_materials where id = p_material_id;
  if v_mat.id is null or v_mat.published is not true or v_mat.withdrawn_at is not null then
    return jsonb_build_object('found', false, 'error', 'not_found');
  end if;

  if coalesce(p_favorite, false) then
    insert into public.mm_material_favorites (partner_id, material_id)
    values (v_self.id, v_mat.id)
    on conflict (partner_id, material_id) do nothing;
  else
    delete from public.mm_material_favorites
    where partner_id = v_self.id and material_id = v_mat.id;
  end if;

  return jsonb_build_object('found', true, 'favorite', coalesce(p_favorite, false), 'material_id', v_mat.id);
end;
$$;

revoke all on function public.mm_toggle_favorite(uuid, boolean) from public, anon;
grant execute on function public.mm_toggle_favorite(uuid, boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- 6) Categories admin list/upsert
-- -----------------------------------------------------------------------------
create or replace function public.mm_list_categories(
  p_program_key text default 'aipify_partner_internal'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_program text := coalesce(nullif(trim(p_program_key), ''), 'aipify_partner_internal');
  v_admin boolean := coalesce(public.is_platform_admin(), false);
  v_partner public.csp_partner_profiles%rowtype;
begin
  if auth.uid() is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized');
  end if;
  if not v_admin then
    -- Sellers may read active categories for their program.
    v_partner := public._csp_messages_partner_for_auth(auth.uid());
    if v_partner.id is null then
      return jsonb_build_object('found', false, 'error', 'forbidden');
    end if;
  end if;

  return jsonb_build_object(
    'found', true,
    'categories', coalesce((
      select jsonb_agg(row_to_json(x)::jsonb order by x.sort_order, x.title)
      from (
        select id, category_key as key, title, sort_order, active
        from public.mm_material_categories
        where program_key = v_program
          and (v_admin or active = true)
        order by sort_order, title
        limit 200
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.mm_list_categories(text) from public, anon;
grant execute on function public.mm_list_categories(text) to authenticated;

create or replace function public.mm_upsert_category(
  p_category_key text,
  p_title text,
  p_sort_order integer default 100,
  p_active boolean default true,
  p_program_key text default 'aipify_partner_internal'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text := lower(trim(coalesce(p_category_key, '')));
  v_title text := trim(coalesce(p_title, ''));
  v_program text := coalesce(nullif(trim(p_program_key), ''), 'aipify_partner_internal');
  v_row public.mm_material_categories%rowtype;
begin
  if auth.uid() is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized');
  end if;
  if not coalesce(public.is_platform_admin(), false) then
    return jsonb_build_object('found', false, 'error', 'forbidden');
  end if;
  if v_key = '' or length(v_key) > 64 or v_title = '' then
    return jsonb_build_object('found', false, 'error', 'invalid_payload');
  end if;

  insert into public.mm_material_categories (program_key, category_key, title, sort_order, active, updated_at)
  values (v_program, v_key, v_title, coalesce(p_sort_order, 100), coalesce(p_active, true), now())
  on conflict (program_key, category_key)
  do update set
    title = excluded.title,
    sort_order = excluded.sort_order,
    active = excluded.active,
    updated_at = now()
  returning * into v_row;

  return jsonb_build_object(
    'found', true,
    'category', jsonb_build_object(
      'id', v_row.id,
      'key', v_row.category_key,
      'title', v_row.title,
      'sort_order', v_row.sort_order,
      'active', v_row.active
    )
  );
end;
$$;

revoke all on function public.mm_upsert_category(text, text, integer, boolean, text) from public, anon;
grant execute on function public.mm_upsert_category(text, text, integer, boolean, text) to authenticated;

comment on table public.mm_material_categories is
  'Marketing materials categories per program. Additive Master V1.';
comment on table public.mm_material_favorites is
  'Seller favorites for published CSP materials. Additive Master V1.';
