-- CANDIDATE ONLY — SQL_APPLY=NO until exact owner Staging YES.
-- Permanent seller collections + sales-link kinds (product / collection / general_store_referral).
-- Reuses sales_partner_merchant_sales_links (present on Staging). Curated resolve returns published products only.
-- Staging: auedugihkduoaikfusqe · Tenant/seller isolation via owner_tenant_id + program_id + seller_membership_id.
-- Does NOT flip APP flags · LIVE_OAUTH=NO · ECONOMIC_ACTIVATION=NO

begin;

do $preflight$
begin
  if to_regclass('public.sales_partner_merchant_sales_links') is null then
    raise exception 'dependency_missing_sales_partner_merchant_sales_links' using errcode = 'P0001';
  end if;
  if to_regclass('public.sales_partner_merchant_products') is null then
    raise exception 'dependency_missing_sales_partner_merchant_products' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_merchant_resolve_tenant_commercial_program(uuid)') is null then
    raise exception 'dependency_missing__sp_merchant_resolve_tenant_commercial_program' using errcode = 'P0001';
  end if;
end
$preflight$;

alter table public.sales_partner_merchant_sales_links
  add column if not exists link_kind text not null default 'general_store_referral',
  add column if not exists product_id uuid,
  add column if not exists collection_id uuid;

do $ck$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'sales_partner_merchant_sales_links_link_kind_check'
  ) then
    alter table public.sales_partner_merchant_sales_links
      add constraint sales_partner_merchant_sales_links_link_kind_check
      check (link_kind in ('product', 'collection', 'general_store_referral'));
  end if;
end
$ck$;

create table if not exists public.sales_partner_merchant_seller_collections (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null,
  owner_tenant_id uuid not null,
  seller_membership_id uuid not null,
  title text not null,
  share_token text not null,
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_tenant_id, program_id, share_token)
);

create table if not exists public.sales_partner_merchant_seller_collection_items (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.sales_partner_merchant_seller_collections(id) on delete cascade,
  program_id uuid not null,
  owner_tenant_id uuid not null,
  product_id uuid not null references public.sales_partner_merchant_products(id),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (collection_id, product_id)
);

create index if not exists sales_partner_seller_collections_seller_idx
  on public.sales_partner_merchant_seller_collections (owner_tenant_id, program_id, seller_membership_id);

revoke all on table public.sales_partner_merchant_seller_collections from public, anon, authenticated;
revoke all on table public.sales_partner_merchant_seller_collection_items from public, anon, authenticated;
alter table public.sales_partner_merchant_seller_collections enable row level security;
alter table public.sales_partner_merchant_seller_collection_items enable row level security;

create or replace function public.list_sales_partner_seller_collections(
  p_program_key text default 'tenant_commercial',
  p_seller_membership_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_key text;
  v_program uuid;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key');
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  return jsonb_build_object(
    'ok', true,
    'program_id', v_program,
    'collections', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'title', c.title,
        'share_token', c.share_token,
        'seller_membership_id', c.seller_membership_id,
        'status', c.status,
        'items', coalesce((
          select jsonb_agg(jsonb_build_object(
            'product_id', i.product_id,
            'sort_order', i.sort_order
          ) order by i.sort_order, i.created_at)
          from public.sales_partner_merchant_seller_collection_items i
          where i.collection_id = c.id
            and i.owner_tenant_id = v_org
        ), '[]'::jsonb),
        'updated_at', c.updated_at
      ) order by c.updated_at desc)
      from public.sales_partner_merchant_seller_collections c
      where c.owner_tenant_id = v_org
        and c.program_id = v_program
        and (p_seller_membership_id is null or c.seller_membership_id = p_seller_membership_id)
    ), '[]'::jsonb)
  );
end;
$function$;

create or replace function public.upsert_sales_partner_seller_collection(
  p_program_key text,
  p_collection_id uuid,
  p_seller_membership_id uuid,
  p_title text,
  p_product_ids uuid[],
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
  v_title text;
  v_token text;
  v_row public.sales_partner_merchant_seller_collections%rowtype;
  v_pid uuid;
  v_ord integer := 0;
  v_pub_count integer;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required', 'persisted', false);
  end if;
  if p_seller_membership_id is null then
    return jsonb_build_object('ok', false, 'reason', 'seller_membership_required', 'persisted', false);
  end if;

  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key', 'persisted', false);
  end if;

  v_title := left(trim(coalesce(p_title, '')), 120);
  if v_title = '' then
    return jsonb_build_object('ok', false, 'reason', 'title_required', 'persisted', false);
  end if;
  if p_product_ids is null or cardinality(p_product_ids) < 1 then
    return jsonb_build_object('ok', false, 'reason', 'items_required', 'persisted', false);
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  select count(*) into v_pub_count
  from public.sales_partner_merchant_products p
  where p.owner_tenant_id = v_org
    and p.program_id = v_program
    and p.publication_status = 'published'
    and p.id = any(p_product_ids);

  if v_pub_count <> cardinality(p_product_ids) then
    return jsonb_build_object('ok', false, 'reason', 'item_not_published', 'persisted', false);
  end if;

  if p_collection_id is not null then
    update public.sales_partner_merchant_seller_collections
    set title = v_title, updated_at = now()
    where id = p_collection_id
      and owner_tenant_id = v_org
      and program_id = v_program
      and seller_membership_id = p_seller_membership_id
    returning * into v_row;
    if not found then
      return jsonb_build_object('ok', false, 'reason', 'collection_not_found', 'persisted', false);
    end if;
    delete from public.sales_partner_merchant_seller_collection_items
    where collection_id = v_row.id and owner_tenant_id = v_org;
  else
    v_token := encode(extensions.gen_random_bytes(12), 'hex');
    insert into public.sales_partner_merchant_seller_collections (
      program_id, owner_tenant_id, seller_membership_id, title, share_token, status
    ) values (
      v_program, v_org, p_seller_membership_id, v_title, v_token, 'active'
    )
    returning * into v_row;
  end if;

  foreach v_pid in array p_product_ids loop
    insert into public.sales_partner_merchant_seller_collection_items (
      collection_id, program_id, owner_tenant_id, product_id, sort_order
    ) values (v_row.id, v_program, v_org, v_pid, v_ord);
    v_ord := v_ord + 1;
  end loop;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'collection', jsonb_build_object(
      'id', v_row.id,
      'title', v_row.title,
      'share_token', v_row.share_token,
      'seller_membership_id', v_row.seller_membership_id,
      'path', '/r/' || v_row.share_token || '/c/' || v_row.id::text
    )
  );
end;
$function$;

create or replace function public.resolve_sales_partner_seller_collection(
  p_share_token text,
  p_collection_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_row public.sales_partner_merchant_seller_collections%rowtype;
begin
  if nullif(trim(coalesce(p_share_token, '')), '') is null or p_collection_id is null then
    return jsonb_build_object('ok', false, 'reason', 'token_and_collection_required');
  end if;

  select * into v_row
  from public.sales_partner_merchant_seller_collections c
  where c.id = p_collection_id
    and c.share_token = trim(p_share_token)
    and c.status = 'active';

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found_or_revoked');
  end if;

  return jsonb_build_object(
    'ok', true,
    'collection', jsonb_build_object(
      'id', v_row.id,
      'title', v_row.title,
      'seller_membership_id', v_row.seller_membership_id,
      'program_id', v_row.program_id
    ),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'product_name', p.product_name,
        'image_url', p.image_url,
        'sales_page_url', p.sales_page_url,
        'currency', p.currency,
        'reference_price_minor', p.reference_price_minor
      ) order by i.sort_order, i.created_at)
      from public.sales_partner_merchant_seller_collection_items i
      join public.sales_partner_merchant_products p
        on p.id = i.product_id
       and p.owner_tenant_id = i.owner_tenant_id
       and p.program_id = i.program_id
       and p.publication_status = 'published'
      where i.collection_id = v_row.id
        and i.owner_tenant_id = v_row.owner_tenant_id
    ), '[]'::jsonb),
    'resolves_curated_selection', true
  );
end;
$function$;

-- Extend sales-link upsert to accept link kinds without replacing the existing signature.
create or replace function public.upsert_sales_partner_merchant_sales_link_v2(
  p_program_key text,
  p_label text,
  p_destination_url text,
  p_destination_path text,
  p_seller_membership_id uuid,
  p_link_kind text,
  p_product_id uuid,
  p_collection_id uuid,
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
  v_label text;
  v_url text;
  v_path text;
  v_kind text;
  v_token text;
  v_row public.sales_partner_merchant_sales_links%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required');
  end if;

  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key');
  end if;

  v_kind := lower(trim(coalesce(p_link_kind, 'general_store_referral')));
  if v_kind not in ('product', 'collection', 'general_store_referral') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_link_kind');
  end if;

  v_label := left(trim(coalesce(p_label, '')), 120);
  v_url := trim(coalesce(p_destination_url, ''));
  v_path := left(trim(coalesce(p_destination_path, '')), 500);
  if v_label = '' then
    return jsonb_build_object('ok', false, 'reason', 'label_required');
  end if;
  if v_url !~* '^https://' then
    return jsonb_build_object('ok', false, 'reason', 'https_destination_required');
  end if;
  if v_kind = 'product' and p_product_id is null then
    return jsonb_build_object('ok', false, 'reason', 'product_id_required');
  end if;
  if v_kind = 'collection' and p_collection_id is null then
    return jsonb_build_object('ok', false, 'reason', 'collection_id_required');
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  if v_kind = 'product' then
    if not exists (
      select 1 from public.sales_partner_merchant_products p
      where p.id = p_product_id
        and p.owner_tenant_id = v_org
        and p.program_id = v_program
        and p.publication_status = 'published'
    ) then
      return jsonb_build_object('ok', false, 'reason', 'product_not_published');
    end if;
  end if;

  if v_kind = 'collection' then
    if not exists (
      select 1 from public.sales_partner_merchant_seller_collections c
      where c.id = p_collection_id
        and c.owner_tenant_id = v_org
        and c.program_id = v_program
        and c.status = 'active'
    ) then
      return jsonb_build_object('ok', false, 'reason', 'collection_not_found');
    end if;
  end if;

  v_token := encode(extensions.gen_random_bytes(16), 'hex');

  insert into public.sales_partner_merchant_sales_links (
    program_id, owner_tenant_id, seller_membership_id, label,
    destination_url, destination_path, token, status,
    link_kind, product_id, collection_id
  ) values (
    v_program, v_org, p_seller_membership_id, v_label,
    v_url, v_path, v_token, 'active',
    v_kind,
    case when v_kind = 'product' then p_product_id else null end,
    case when v_kind = 'collection' then p_collection_id else null end
  )
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'link', jsonb_build_object(
      'id', v_row.id,
      'label', v_row.label,
      'token', v_row.token,
      'link_kind', v_row.link_kind,
      'product_id', v_row.product_id,
      'collection_id', v_row.collection_id,
      'status', v_row.status,
      'path', case
        when v_row.link_kind = 'product' then '/r/' || v_row.token || '/p/' || v_row.product_id::text
        when v_row.link_kind = 'collection' then '/r/' || v_row.token || '/c/' || v_row.collection_id::text
        else '/r/' || v_row.token
      end
    )
  );
end;
$function$;

revoke all on function public.list_sales_partner_seller_collections(text, uuid) from public, anon, authenticated;
revoke all on function public.upsert_sales_partner_seller_collection(text, uuid, uuid, text, uuid[], text)
  from public, anon, authenticated;
revoke all on function public.resolve_sales_partner_seller_collection(text, uuid) from public, anon, authenticated;
revoke all on function public.upsert_sales_partner_merchant_sales_link_v2(
  text, text, text, text, uuid, text, uuid, uuid, text
) from public, anon, authenticated;

grant execute on function public.list_sales_partner_seller_collections(text, uuid) to authenticated;
grant execute on function public.upsert_sales_partner_seller_collection(text, uuid, uuid, text, uuid[], text)
  to authenticated;
grant execute on function public.resolve_sales_partner_seller_collection(text, uuid) to authenticated, anon;
grant execute on function public.upsert_sales_partner_merchant_sales_link_v2(
  text, text, text, text, uuid, text, uuid, uuid, text
) to authenticated;

grant execute on function public.list_sales_partner_seller_collections(text, uuid) to service_role;
grant execute on function public.upsert_sales_partner_seller_collection(text, uuid, uuid, text, uuid[], text)
  to service_role;
grant execute on function public.resolve_sales_partner_seller_collection(text, uuid) to service_role;
grant execute on function public.upsert_sales_partner_merchant_sales_link_v2(
  text, text, text, text, uuid, text, uuid, uuid, text
) to service_role;

commit;
