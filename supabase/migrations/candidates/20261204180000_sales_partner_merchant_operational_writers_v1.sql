-- CANDIDATE ONLY — do not apply without exact owner YES naming this file + SHA256.
-- Merchant operational writers: seller applications, sales links, materials/learning.
-- Depends: Y2 tables (20261130150000) + Y3 helpers (_sp_merchant_resolve_tenant_commercial_program,
--          _sp_branding_resolve_organization, _sp_branding_assert_write_actor).
-- Does NOT flip APP flags. Does NOT email. Does NOT create Storage buckets.
-- Growth Partners (CSP) tables are never written.
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw

begin;

do $preflight$
begin
  if to_regclass('public.sales_partner_seller_applications') is null then
    raise exception 'dependency_missing_sales_partner_seller_applications' using errcode = 'P0001';
  end if;
  if to_regclass('public.sales_partner_merchant_sales_links') is null then
    raise exception 'dependency_missing_sales_partner_merchant_sales_links' using errcode = 'P0001';
  end if;
  if to_regclass('public.sales_partner_merchant_materials') is null then
    raise exception 'dependency_missing_sales_partner_merchant_materials' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_merchant_resolve_tenant_commercial_program(uuid)') is null then
    raise exception 'dependency_missing__sp_merchant_resolve_tenant_commercial_program' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_branding_resolve_organization()') is null then
    raise exception 'dependency_missing__sp_branding_resolve_organization' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_branding_assert_write_actor(uuid)') is null then
    raise exception 'dependency_missing__sp_branding_assert_write_actor' using errcode = 'P0001';
  end if;
end
$preflight$;

create or replace function public.list_sales_partner_seller_applications(
  p_program_key text default 'tenant_commercial',
  p_status text default null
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
  v_status text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key');
  end if;

  v_status := nullif(lower(trim(coalesce(p_status, ''))), '');
  if v_status is not null and v_status not in ('pending', 'approved', 'declined', 'withdrawn') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_status');
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  return jsonb_build_object(
    'ok', true,
    'program_id', v_program,
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id,
        'applicant_email', a.applicant_email,
        'full_name', a.full_name,
        'company_name', a.company_name,
        'status', a.status,
        'created_at', a.created_at,
        'decided_at', a.decided_at
      ) order by a.created_at desc)
      from public.sales_partner_seller_applications a
      where a.owner_tenant_id = v_org
        and a.program_id = v_program
        and (v_status is null or a.status = v_status)
    ), '[]'::jsonb)
  );
end;
$function$;

create or replace function public.decide_sales_partner_seller_application(
  p_application_id uuid,
  p_decision text,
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
  v_program uuid;
  v_decision text;
  v_row public.sales_partner_seller_applications%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if coalesce(p_confirmation, false) is not true then
    return jsonb_build_object('ok', false, 'reason', 'confirmation_required');
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required');
  end if;

  v_decision := lower(trim(coalesce(p_decision, '')));
  if v_decision not in ('approved', 'declined') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_decision');
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  select * into v_row
  from public.sales_partner_seller_applications a
  where a.id = p_application_id
    and a.owner_tenant_id = v_org
    and a.program_id = v_program
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'application_not_found');
  end if;
  if v_row.status <> 'pending' then
    return jsonb_build_object('ok', true, 'persisted', false, 'reason', 'already_decided', 'status', v_row.status);
  end if;

  update public.sales_partner_seller_applications
  set status = v_decision,
      decided_at = now(),
      decided_by_auth_user_id = auth.uid(),
      updated_at = now()
  where id = v_row.id
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'application', jsonb_build_object(
      'id', v_row.id,
      'status', v_row.status,
      'decided_at', v_row.decided_at
    )
  );
end;
$function$;

create or replace function public.list_sales_partner_merchant_sales_links(
  p_program_key text default 'tenant_commercial'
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
    'links', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id,
        'label', l.label,
        'destination_url', l.destination_url,
        'destination_path', l.destination_path,
        'token', l.token,
        'status', l.status,
        'seller_membership_id', l.seller_membership_id,
        'created_at', l.created_at
      ) order by l.created_at desc)
      from public.sales_partner_merchant_sales_links l
      where l.owner_tenant_id = v_org
        and l.program_id = v_program
    ), '[]'::jsonb)
  );
end;
$function$;

create or replace function public.upsert_sales_partner_merchant_sales_link(
  p_program_key text,
  p_label text,
  p_destination_url text,
  p_destination_path text,
  p_seller_membership_id uuid,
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

  v_label := left(trim(coalesce(p_label, '')), 120);
  v_url := trim(coalesce(p_destination_url, ''));
  v_path := left(trim(coalesce(p_destination_path, '')), 500);
  if v_label = '' then
    return jsonb_build_object('ok', false, 'reason', 'label_required');
  end if;
  if v_url !~* '^https://' then
    return jsonb_build_object('ok', false, 'reason', 'https_destination_required');
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  v_token := encode(extensions.gen_random_bytes(16), 'hex');

  insert into public.sales_partner_merchant_sales_links (
    program_id, owner_tenant_id, seller_membership_id, label,
    destination_url, destination_path, token, status
  ) values (
    v_program, v_org, p_seller_membership_id, v_label,
    v_url, v_path, v_token, 'active'
  )
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'link', jsonb_build_object(
      'id', v_row.id,
      'label', v_row.label,
      'destination_url', v_row.destination_url,
      'destination_path', v_row.destination_path,
      'token', v_row.token,
      'status', v_row.status
    )
  );
end;
$function$;

create or replace function public.revoke_sales_partner_merchant_sales_link(
  p_link_id uuid,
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
  v_program uuid;
  v_row public.sales_partner_merchant_sales_links%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if coalesce(p_confirmation, false) is not true then
    return jsonb_build_object('ok', false, 'reason', 'confirmation_required');
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required');
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  update public.sales_partner_merchant_sales_links
  set status = 'revoked', updated_at = now()
  where id = p_link_id
    and owner_tenant_id = v_org
    and program_id = v_program
  returning * into v_row;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'link_not_found');
  end if;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'link', jsonb_build_object('id', v_row.id, 'status', v_row.status)
  );
end;
$function$;

create or replace function public.list_sales_partner_merchant_materials(
  p_program_key text default 'tenant_commercial',
  p_include_drafts boolean default true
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
    'materials', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'title', m.title,
        'body', m.body,
        'external_url', m.external_url,
        'status', m.status,
        'created_at', m.created_at,
        'updated_at', m.updated_at
      ) order by m.updated_at desc)
      from public.sales_partner_merchant_materials m
      where m.owner_tenant_id = v_org
        and m.program_id = v_program
        and (coalesce(p_include_drafts, true) or m.status = 'published')
    ), '[]'::jsonb)
  );
end;
$function$;

create or replace function public.upsert_sales_partner_merchant_material(
  p_program_key text,
  p_material_id uuid,
  p_title text,
  p_body text,
  p_external_url text,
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
  v_body text;
  v_url text;
  v_row public.sales_partner_merchant_materials%rowtype;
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

  v_title := left(trim(coalesce(p_title, '')), 200);
  v_body := left(trim(coalesce(p_body, '')), 20000);
  v_url := nullif(trim(coalesce(p_external_url, '')), '');
  if v_title = '' then
    return jsonb_build_object('ok', false, 'reason', 'title_required');
  end if;
  if v_url is not null and v_url !~* '^https://' then
    return jsonb_build_object('ok', false, 'reason', 'https_url_required');
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  if p_material_id is not null then
    update public.sales_partner_merchant_materials
    set title = v_title,
        body = v_body,
        external_url = v_url,
        updated_at = now()
    where id = p_material_id
      and owner_tenant_id = v_org
      and program_id = v_program
    returning * into v_row;
    if not found then
      return jsonb_build_object('ok', false, 'reason', 'material_not_found');
    end if;
  else
    insert into public.sales_partner_merchant_materials (
      program_id, owner_tenant_id, title, body, external_url, status
    ) values (
      v_program, v_org, v_title, v_body, v_url, 'draft'
    )
    returning * into v_row;
  end if;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'material', jsonb_build_object(
      'id', v_row.id,
      'title', v_row.title,
      'status', v_row.status,
      'updated_at', v_row.updated_at
    )
  );
end;
$function$;

create or replace function public.publish_sales_partner_merchant_material(
  p_material_id uuid,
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
  v_program uuid;
  v_row public.sales_partner_merchant_materials%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if coalesce(p_confirmation, false) is not true then
    return jsonb_build_object('ok', false, 'reason', 'confirmation_required');
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required');
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  update public.sales_partner_merchant_materials
  set status = 'published', updated_at = now()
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
    'material', jsonb_build_object('id', v_row.id, 'status', v_row.status)
  );
end;
$function$;

create or replace function public.list_published_sales_partner_merchant_materials_for_seller(
  p_program_key text default 'tenant_commercial'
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
  v_membership uuid;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key');
  end if;

  v_org := public._sp_branding_resolve_organization();
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  select m.id into v_membership
  from public.sales_partner_program_memberships m
  join public.sales_partner_programs p on p.id = m.program_id
  where m.program_id = v_program
    and p.owner_tenant_id = v_org
    and p.kind = 'tenant_commercial'
    and m.seller_user_id = auth.uid()
    and m.role = 'seller'
    and m.status = 'active'
  limit 1;

  if v_membership is null then
    return jsonb_build_object('ok', false, 'reason', 'seller_not_active');
  end if;

  return jsonb_build_object(
    'ok', true,
    'program_id', v_program,
    'materials', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', mat.id,
        'title', mat.title,
        'body', mat.body,
        'external_url', mat.external_url,
        'updated_at', mat.updated_at
      ) order by mat.updated_at desc)
      from public.sales_partner_merchant_materials mat
      where mat.owner_tenant_id = v_org
        and mat.program_id = v_program
        and mat.status = 'published'
    ), '[]'::jsonb)
  );
end;
$function$;

revoke all on function public.list_sales_partner_seller_applications(text, text) from public, anon, authenticated;
revoke all on function public.decide_sales_partner_seller_application(uuid, text, boolean, text) from public, anon, authenticated;
revoke all on function public.list_sales_partner_merchant_sales_links(text) from public, anon, authenticated;
revoke all on function public.upsert_sales_partner_merchant_sales_link(text, text, text, text, uuid, text) from public, anon, authenticated;
revoke all on function public.revoke_sales_partner_merchant_sales_link(uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.list_sales_partner_merchant_materials(text, boolean) from public, anon, authenticated;
revoke all on function public.upsert_sales_partner_merchant_material(text, uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.publish_sales_partner_merchant_material(uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.list_published_sales_partner_merchant_materials_for_seller(text) from public, anon, authenticated;

grant execute on function public.list_sales_partner_seller_applications(text, text) to authenticated;
grant execute on function public.decide_sales_partner_seller_application(uuid, text, boolean, text) to authenticated;
grant execute on function public.list_sales_partner_merchant_sales_links(text) to authenticated;
grant execute on function public.upsert_sales_partner_merchant_sales_link(text, text, text, text, uuid, text) to authenticated;
grant execute on function public.revoke_sales_partner_merchant_sales_link(uuid, boolean, text) to authenticated;
grant execute on function public.list_sales_partner_merchant_materials(text, boolean) to authenticated;
grant execute on function public.upsert_sales_partner_merchant_material(text, uuid, text, text, text, text) to authenticated;
grant execute on function public.publish_sales_partner_merchant_material(uuid, boolean, text) to authenticated;
grant execute on function public.list_published_sales_partner_merchant_materials_for_seller(text) to authenticated;

commit;
