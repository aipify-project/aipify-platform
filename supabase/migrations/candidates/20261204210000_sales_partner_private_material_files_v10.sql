-- PREPARED_ONLY — do not apply without owner YES (Staging V10 pack).
-- Agent 4 V10 — Private material file metadata on merchant materials.
-- Depends: Y8 merchant materials writers LIVE on Staging.
-- Does NOT create Storage bucket (see 20261204220000).
-- production=NO until separate Production YES.

alter table public.sales_partner_merchant_materials
  add column if not exists category text not null default 'sales_material',
  add column if not exists storage_path text,
  add column if not exists original_filename text,
  add column if not exists mime_type text,
  add column if not exists byte_size integer,
  add column if not exists checksum_sha256 text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'sales_partner_merchant_materials_category_check'
  ) then
    alter table public.sales_partner_merchant_materials
      add constraint sales_partner_merchant_materials_category_check
      check (category = any (array[
        'product_image'::text,
        'campaign_image'::text,
        'sales_material'::text,
        'document_pdf'::text,
        'presentation'::text,
        'other_allowed'::text
      ]));
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'sales_partner_merchant_materials_byte_size_check'
  ) then
    alter table public.sales_partner_merchant_materials
      add constraint sales_partner_merchant_materials_byte_size_check
      check (byte_size is null or (byte_size > 0 and byte_size <= 26214400));
  end if;
end $$;

create or replace function public._sp_branding_is_write_actor(p_organization_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
begin
  begin
    perform public._sp_branding_assert_write_actor(p_organization_id);
    return true;
  exception when others then
    return false;
  end;
end;
$function$;

create or replace function public.attach_sales_partner_merchant_material_file(
  p_material_id uuid,
  p_category text,
  p_storage_path text,
  p_original_filename text,
  p_mime_type text,
  p_byte_size integer,
  p_checksum_sha256 text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_program uuid;
  v_row public.sales_partner_merchant_materials%rowtype;
  v_category text;
  v_path text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required');
  end if;

  v_category := trim(coalesce(p_category, ''));
  if v_category not in (
    'product_image','campaign_image','sales_material','document_pdf','presentation','other_allowed'
  ) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_category');
  end if;

  v_path := trim(coalesce(p_storage_path, ''));
  if v_path = '' or v_path ~ '\.\.' or v_path !~ '^sp/tenant_commercial/' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_storage_path');
  end if;
  -- Growth Partners plane must never attach under tenant_commercial materials.
  if v_path like 'sp/growth_partners_csp/%' then
    return jsonb_build_object('ok', false, 'reason', 'program_kind_isolation');
  end if;

  if p_byte_size is null or p_byte_size <= 0 or p_byte_size > 26214400 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_byte_size');
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  update public.sales_partner_merchant_materials
  set category = v_category,
      storage_path = v_path,
      original_filename = left(trim(coalesce(p_original_filename, '')), 128),
      mime_type = left(trim(coalesce(p_mime_type, '')), 120),
      byte_size = p_byte_size,
      checksum_sha256 = nullif(trim(coalesce(p_checksum_sha256, '')), ''),
      updated_at = now()
  where id = p_material_id
    and owner_tenant_id = v_org
    and program_id = v_program
  returning * into v_row;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'material_not_found');
  end if;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'material', jsonb_build_object(
      'id', v_row.id,
      'category', v_row.category,
      'storage_path', v_row.storage_path,
      'status', v_row.status,
      'mime_type', v_row.mime_type,
      'byte_size', v_row.byte_size
    )
  );
end;
$function$;

create or replace function public.authorize_sales_partner_merchant_material_download(
  p_material_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_program uuid;
  v_row public.sales_partner_merchant_materials%rowtype;
  v_role text;
  v_status text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  v_org := public._sp_branding_resolve_organization();
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  select * into v_row
  from public.sales_partner_merchant_materials
  where id = p_material_id
    and owner_tenant_id = v_org
    and program_id = v_program;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'material_not_found');
  end if;

  -- Owners/admins may preview any status for their tenant program.
  if public._sp_branding_is_write_actor(v_org) then
    if nullif(trim(coalesce(v_row.storage_path, '')), '') is null then
      return jsonb_build_object('ok', false, 'reason', 'file_not_attached');
    end if;
    return jsonb_build_object(
      'ok', true,
      'access', 'owner_admin',
      'storage_path', v_row.storage_path,
      'mime_type', v_row.mime_type,
      'original_filename', v_row.original_filename,
      'status', v_row.status,
      'program_kind', 'tenant_commercial'
    );
  end if;

  select m.role, m.status into v_role, v_status
  from public.sales_partner_program_memberships m
  where m.program_id = v_program
    and m.seller_user_id = auth.uid()
  limit 1;

  if v_role is distinct from 'seller' or v_status is distinct from 'active' then
    return jsonb_build_object('ok', false, 'reason', 'seller_not_active');
  end if;

  if v_row.status is distinct from 'published' then
    return jsonb_build_object('ok', false, 'reason', 'material_not_published');
  end if;

  if nullif(trim(coalesce(v_row.storage_path, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'file_not_attached');
  end if;

  return jsonb_build_object(
    'ok', true,
    'access', 'seller',
    'storage_path', v_row.storage_path,
    'mime_type', v_row.mime_type,
    'original_filename', v_row.original_filename,
    'status', v_row.status,
    'program_kind', 'tenant_commercial'
  );
end;
$function$;

revoke all on function public.attach_sales_partner_merchant_material_file(uuid, text, text, text, text, integer, text, text)
  from public, anon, authenticated;
revoke all on function public.authorize_sales_partner_merchant_material_download(uuid)
  from public, anon, authenticated;
revoke all on function public._sp_branding_is_write_actor(uuid)
  from public, anon, authenticated;

grant execute on function public.attach_sales_partner_merchant_material_file(uuid, text, text, text, text, integer, text, text)
  to authenticated;
grant execute on function public.authorize_sales_partner_merchant_material_download(uuid)
  to authenticated;
