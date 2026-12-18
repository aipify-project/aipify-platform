-- CANDIDATE ONLY — do not apply without exact owner YES.
-- Items 3–8 Core RPCs for merchant operational tables (depends on greenfield schema applied).
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw
-- Does NOT flip APP flags. Does NOT send email. Does NOT enable live Shopify/Woo.
-- local_fixture conversion credit only when called with provider=local_fixture.

begin;

create or replace function public._sp_merchant_require_admin_org()
returns uuid
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_user_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  return v_org;
end;
$function$;

create or replace function public._sp_merchant_require_program(p_org uuid, p_program_id uuid)
returns public.sales_partner_programs
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_program public.sales_partner_programs%rowtype;
begin
  select * into v_program
  from public.sales_partner_programs
  where id = p_program_id
    and owner_tenant_id = p_org
    and kind = 'tenant_commercial'
    and active is true;
  if not found then
    raise exception 'program_not_found_or_forbidden' using errcode = '42501';
  end if;
  return v_program;
end;
$function$;

-- ITEM 3: recruitment draft/publish
create or replace function public.upsert_sales_partner_recruitment_landing(
  p_program_id uuid,
  p_company_display_name text,
  p_program_display_name text,
  p_headline text,
  p_intro text,
  p_benefits_text text,
  p_support_contact text,
  p_destination_website_url text,
  p_terms_url text,
  p_privacy_url text,
  p_logo_path text,
  p_slug_candidate text,
  p_publish boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid := public._sp_merchant_require_admin_org();
  v_program public.sales_partner_programs;
  v_row public.sales_partner_recruitment_landings%rowtype;
  v_slug text;
  v_snapshot jsonb;
begin
  v_program := public._sp_merchant_require_program(v_org, p_program_id);

  if nullif(trim(p_company_display_name), '') is null
     or nullif(trim(p_program_display_name), '') is null
     or nullif(trim(p_headline), '') is null
     or nullif(trim(p_intro), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'required_fields');
  end if;

  v_slug := nullif(regexp_replace(lower(coalesce(p_slug_candidate, '')), '[^a-z0-9-]+', '-', 'g'), '');
  if v_slug is not null then
    v_slug := trim(both '-' from v_slug);
  end if;

  insert into public.sales_partner_recruitment_landings (
    program_id, owner_tenant_id, slug, status,
    company_display_name, program_display_name, headline, intro, benefits_text,
    support_contact, destination_website_url, terms_url, privacy_url, logo_path, updated_at
  ) values (
    v_program.id, v_org, case when p_publish then v_slug else null end,
    case when p_publish then 'published' else 'draft' end,
    trim(p_company_display_name), trim(p_program_display_name), trim(p_headline), trim(p_intro),
    coalesce(p_benefits_text, ''), nullif(trim(p_support_contact), ''),
    nullif(trim(p_destination_website_url), ''), nullif(trim(p_terms_url), ''),
    nullif(trim(p_privacy_url), ''), nullif(trim(p_logo_path), ''), now()
  )
  on conflict (owner_tenant_id, program_id) do update set
    company_display_name = excluded.company_display_name,
    program_display_name = excluded.program_display_name,
    headline = excluded.headline,
    intro = excluded.intro,
    benefits_text = excluded.benefits_text,
    support_contact = excluded.support_contact,
    destination_website_url = excluded.destination_website_url,
    terms_url = excluded.terms_url,
    privacy_url = excluded.privacy_url,
    logo_path = excluded.logo_path,
    updated_at = now()
  returning * into v_row;

  if p_publish then
    if v_slug is null or length(v_slug) < 3 then
      return jsonb_build_object('ok', false, 'reason', 'slug_required_for_publish');
    end if;
    v_snapshot := jsonb_build_object(
      'companyDisplayName', v_row.company_display_name,
      'programDisplayName', v_row.program_display_name,
      'headline', v_row.headline,
      'intro', v_row.intro,
      'benefitsText', v_row.benefits_text,
      'supportContact', v_row.support_contact,
      'termsUrl', v_row.terms_url,
      'privacyUrl', v_row.privacy_url,
      'logoPath', v_row.logo_path
    );
    update public.sales_partner_recruitment_landings
    set status = 'published',
        slug = v_slug,
        published_snapshot = v_snapshot,
        published_at = now(),
        updated_at = now()
    where id = v_row.id
    returning * into v_row;
  end if;

  return jsonb_build_object('ok', true, 'persisted', true, 'landing', to_jsonb(v_row));
end;
$function$;

create or replace function public.get_public_sales_partner_recruitment_landing(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_row public.sales_partner_recruitment_landings%rowtype;
  v_slug text := nullif(trim(lower(p_slug)), '');
begin
  if v_slug is null or v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_slug');
  end if;
  select * into v_row
  from public.sales_partner_recruitment_landings
  where slug = v_slug and status = 'published';
  if not found or v_row.published_snapshot is null then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  return jsonb_build_object(
    'ok', true,
    'slug', v_row.slug,
    'program_id', v_row.program_id,
    'snapshot', v_row.published_snapshot
  );
end;
$function$;

-- ITEM 4: applications
create or replace function public.submit_sales_partner_seller_application(
  p_program_id uuid,
  p_applicant_email text,
  p_full_name text,
  p_company_name text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_program public.sales_partner_programs%rowtype;
  v_email text := lower(trim(p_applicant_email));
  v_key text := trim(p_idempotency_key);
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if v_email is null or position('@' in v_email) = 0 or nullif(trim(p_full_name), '') is null or v_key = '' then
    return jsonb_build_object('ok', false, 'reason', 'validation_failed');
  end if;

  select * into v_program
  from public.sales_partner_programs
  where id = p_program_id and kind = 'tenant_commercial' and active is true;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'program_not_found');
  end if;

  insert into public.sales_partner_seller_applications (
    program_id, owner_tenant_id, applicant_auth_user_id, applicant_email, full_name,
    company_name, status, idempotency_key
  ) values (
    v_program.id, v_program.owner_tenant_id, auth.uid(), v_email, trim(p_full_name),
    nullif(trim(p_company_name), ''), 'pending', v_key
  )
  on conflict (owner_tenant_id, program_id, idempotency_key) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id
    from public.sales_partner_seller_applications
    where owner_tenant_id = v_program.owner_tenant_id
      and program_id = v_program.id
      and idempotency_key = v_key;
    return jsonb_build_object('ok', true, 'persisted', true, 'replay', true, 'application_id', v_id);
  end if;

  return jsonb_build_object('ok', true, 'persisted', true, 'replay', false, 'application_id', v_id);
end;
$function$;

create or replace function public.decide_sales_partner_seller_application(
  p_application_id uuid,
  p_decision text,
  p_activate_seat boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid := public._sp_merchant_require_admin_org();
  v_app public.sales_partner_seller_applications%rowtype;
  v_capacity jsonb;
  v_activate jsonb;
begin
  if p_decision not in ('approved', 'declined') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_decision');
  end if;

  select * into v_app
  from public.sales_partner_seller_applications
  where id = p_application_id and owner_tenant_id = v_org
  for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if v_app.status is distinct from 'pending' then
    return jsonb_build_object('ok', false, 'reason', 'not_pending', 'status', v_app.status);
  end if;

  update public.sales_partner_seller_applications
  set status = p_decision,
      decided_at = now(),
      decided_by_auth_user_id = auth.uid(),
      updated_at = now()
  where id = v_app.id;

  if p_decision = 'approved' and p_activate_seat and v_app.applicant_auth_user_id is not null then
    v_capacity := public.assert_sales_partner_seller_capacity(v_app.program_id);
    if coalesce((v_capacity->>'ok')::boolean, false) is not true then
      return jsonb_build_object('ok', false, 'reason', 'capacity_blocked', 'capacity', v_capacity);
    end if;
    v_activate := public.activate_sales_partner_seller_seat(
      v_app.program_id, v_app.applicant_auth_user_id, 'seller'
    );
    return jsonb_build_object('ok', true, 'decision', p_decision, 'activation', v_activate, 'capacity', v_capacity);
  end if;

  return jsonb_build_object('ok', true, 'decision', p_decision);
end;
$function$;

-- ITEM 5: sales links
create or replace function public.create_sales_partner_merchant_sales_link(
  p_program_id uuid,
  p_label text,
  p_destination_url text,
  p_destination_path text default '',
  p_seller_membership_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid := public._sp_merchant_require_admin_org();
  v_program public.sales_partner_programs;
  v_token text := encode(gen_random_bytes(16), 'hex');
  v_id uuid;
begin
  v_program := public._sp_merchant_require_program(v_org, p_program_id);
  if nullif(trim(p_label), '') is null or p_destination_url !~ '^https://' then
    return jsonb_build_object('ok', false, 'reason', 'validation_failed');
  end if;
  insert into public.sales_partner_merchant_sales_links (
    program_id, owner_tenant_id, seller_membership_id, label, destination_url, destination_path, token
  ) values (
    v_program.id, v_org, p_seller_membership_id, trim(p_label), trim(p_destination_url),
    coalesce(p_destination_path, ''), v_token
  ) returning id into v_id;
  return jsonb_build_object('ok', true, 'persisted', true, 'link_id', v_id, 'token', v_token);
end;
$function$;

-- ITEM 6: commission rules
create or replace function public.upsert_sales_partner_merchant_commission_rule(
  p_program_id uuid,
  p_mode text,
  p_fixed_amount_minor bigint,
  p_currency text,
  p_percent_basis_points integer,
  p_approval_delay_days integer default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid := public._sp_merchant_require_admin_org();
  v_program public.sales_partner_programs;
  v_id uuid;
begin
  v_program := public._sp_merchant_require_program(v_org, p_program_id);
  if p_mode = 'fixed' then
    if p_fixed_amount_minor is null or p_fixed_amount_minor < 0 or p_currency is null then
      return jsonb_build_object('ok', false, 'reason', 'fixed_invalid');
    end if;
  elsif p_mode = 'percent' then
    if p_percent_basis_points is null or p_percent_basis_points < 0 or p_percent_basis_points > 10000 then
      return jsonb_build_object('ok', false, 'reason', 'percent_invalid');
    end if;
  else
    return jsonb_build_object('ok', false, 'reason', 'mode_invalid');
  end if;

  insert into public.sales_partner_merchant_commission_rules (
    program_id, owner_tenant_id, mode, fixed_amount_minor, currency, percent_basis_points, approval_delay_days
  ) values (
    v_program.id, v_org, p_mode,
    case when p_mode = 'fixed' then p_fixed_amount_minor else null end,
    case when p_mode = 'fixed' then upper(p_currency) else null end,
    case when p_mode = 'percent' then p_percent_basis_points else null end,
    p_approval_delay_days
  ) returning id into v_id;

  return jsonb_build_object('ok', true, 'persisted', true, 'rule_id', v_id);
end;
$function$;

-- ITEM 7: conversion ingest (local_fixture only in this candidate)
create or replace function public.ingest_sales_partner_merchant_conversion(
  p_program_id uuid,
  p_provider text,
  p_provider_event_id text,
  p_provider_order_id text,
  p_event_kind text,
  p_currency text,
  p_net_eligible_minor bigint,
  p_occurred_at timestamptz,
  p_sales_link_token text default null,
  p_seller_membership_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid := public._sp_merchant_require_admin_org();
  v_program public.sales_partner_programs;
  v_key text;
  v_rule public.sales_partner_merchant_commission_rules%rowtype;
  v_commission bigint := 0;
  v_id uuid;
begin
  v_program := public._sp_merchant_require_program(v_org, p_program_id);
  if p_provider is distinct from 'local_fixture' then
    return jsonb_build_object('ok', false, 'reason', 'provider_not_activated');
  end if;
  if p_net_eligible_minor is null or p_net_eligible_minor < 0 then
    return jsonb_build_object('ok', false, 'reason', 'net_invalid');
  end if;

  v_key := p_provider || ':' || trim(p_provider_event_id);

  select * into v_rule
  from public.sales_partner_merchant_commission_rules
  where owner_tenant_id = v_org and program_id = v_program.id
  order by effective_from desc
  limit 1;

  if found then
    if v_rule.mode = 'fixed' then
      v_commission := coalesce(v_rule.fixed_amount_minor, 0);
    else
      v_commission := (p_net_eligible_minor * coalesce(v_rule.percent_basis_points, 0)) / 10000;
    end if;
  end if;

  insert into public.sales_partner_merchant_conversion_events (
    program_id, owner_tenant_id, seller_membership_id, provider, provider_event_id, provider_order_id,
    event_kind, currency, net_eligible_minor, sales_link_token, occurred_at, idempotency_key,
    commission_rule_snapshot, commission_minor, status
  ) values (
    v_program.id, v_org, p_seller_membership_id, p_provider, trim(p_provider_event_id), trim(p_provider_order_id),
    p_event_kind, upper(p_currency), p_net_eligible_minor, p_sales_link_token, p_occurred_at, v_key,
    case when found then to_jsonb(v_rule) else null end, v_commission, 'registered'
  )
  on conflict (owner_tenant_id, program_id, idempotency_key) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.sales_partner_merchant_conversion_events
    where owner_tenant_id = v_org and program_id = v_program.id and idempotency_key = v_key;
    return jsonb_build_object('ok', true, 'credited', false, 'replay', true, 'event_id', v_id);
  end if;

  return jsonb_build_object('ok', true, 'credited', true, 'replay', false, 'event_id', v_id, 'commission_minor', v_commission);
end;
$function$;

-- ITEM 8: materials / learning
create or replace function public.upsert_sales_partner_merchant_material(
  p_program_id uuid,
  p_title text,
  p_body text,
  p_external_url text,
  p_status text default 'draft',
  p_material_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid := public._sp_merchant_require_admin_org();
  v_program public.sales_partner_programs;
  v_id uuid;
begin
  v_program := public._sp_merchant_require_program(v_org, p_program_id);
  if nullif(trim(p_title), '') is null or p_status not in ('draft', 'published', 'archived') then
    return jsonb_build_object('ok', false, 'reason', 'validation_failed');
  end if;
  if p_material_id is null then
    insert into public.sales_partner_merchant_materials (
      program_id, owner_tenant_id, title, body, external_url, status
    ) values (
      v_program.id, v_org, trim(p_title), coalesce(p_body, ''), nullif(trim(p_external_url), ''), p_status
    ) returning id into v_id;
  else
    update public.sales_partner_merchant_materials
    set title = trim(p_title), body = coalesce(p_body, ''), external_url = nullif(trim(p_external_url), ''),
        status = p_status, updated_at = now()
    where id = p_material_id and owner_tenant_id = v_org and program_id = v_program.id
    returning id into v_id;
    if v_id is null then
      return jsonb_build_object('ok', false, 'reason', 'not_found');
    end if;
  end if;
  return jsonb_build_object('ok', true, 'persisted', true, 'material_id', v_id);
end;
$function$;

create or replace function public.upsert_sales_partner_merchant_learning_item(
  p_program_id uuid,
  p_title text,
  p_body text,
  p_external_url text,
  p_status text default 'draft',
  p_item_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid := public._sp_merchant_require_admin_org();
  v_program public.sales_partner_programs;
  v_id uuid;
begin
  v_program := public._sp_merchant_require_program(v_org, p_program_id);
  if nullif(trim(p_title), '') is null or p_status not in ('draft', 'published', 'archived') then
    return jsonb_build_object('ok', false, 'reason', 'validation_failed');
  end if;
  if p_item_id is null then
    insert into public.sales_partner_merchant_learning_items (
      program_id, owner_tenant_id, title, body, external_url, status
    ) values (
      v_program.id, v_org, trim(p_title), coalesce(p_body, ''), nullif(trim(p_external_url), ''), p_status
    ) returning id into v_id;
  else
    update public.sales_partner_merchant_learning_items
    set title = trim(p_title), body = coalesce(p_body, ''), external_url = nullif(trim(p_external_url), ''),
        status = p_status, updated_at = now()
    where id = p_item_id and owner_tenant_id = v_org and program_id = v_program.id
    returning id into v_id;
    if v_id is null then
      return jsonb_build_object('ok', false, 'reason', 'not_found');
    end if;
  end if;
  return jsonb_build_object('ok', true, 'persisted', true, 'item_id', v_id);
end;
$function$;

revoke all on function public._sp_merchant_require_admin_org() from public, anon, authenticated;
revoke all on function public._sp_merchant_require_program(uuid, uuid) from public, anon, authenticated;
revoke all on function public.upsert_sales_partner_recruitment_landing(uuid, text, text, text, text, text, text, text, text, text, text, text, boolean) from public, anon;
revoke all on function public.get_public_sales_partner_recruitment_landing(text) from public;
revoke all on function public.submit_sales_partner_seller_application(uuid, text, text, text, text) from public, anon;
revoke all on function public.decide_sales_partner_seller_application(uuid, text, boolean) from public, anon;
revoke all on function public.create_sales_partner_merchant_sales_link(uuid, text, text, text, uuid) from public, anon;
revoke all on function public.upsert_sales_partner_merchant_commission_rule(uuid, text, bigint, text, integer, integer) from public, anon;
revoke all on function public.ingest_sales_partner_merchant_conversion(uuid, text, text, text, text, text, bigint, timestamptz, text, uuid) from public, anon;
revoke all on function public.upsert_sales_partner_merchant_material(uuid, text, text, text, text, uuid) from public, anon;
revoke all on function public.upsert_sales_partner_merchant_learning_item(uuid, text, text, text, text, uuid) from public, anon;

grant execute on function public.upsert_sales_partner_recruitment_landing(uuid, text, text, text, text, text, text, text, text, text, text, text, boolean) to authenticated;
grant execute on function public.get_public_sales_partner_recruitment_landing(text) to anon, authenticated;
grant execute on function public.submit_sales_partner_seller_application(uuid, text, text, text, text) to authenticated;
grant execute on function public.decide_sales_partner_seller_application(uuid, text, boolean) to authenticated;
grant execute on function public.create_sales_partner_merchant_sales_link(uuid, text, text, text, uuid) to authenticated;
grant execute on function public.upsert_sales_partner_merchant_commission_rule(uuid, text, bigint, text, integer, integer) to authenticated;
grant execute on function public.ingest_sales_partner_merchant_conversion(uuid, text, text, text, text, text, bigint, timestamptz, text, uuid) to authenticated;
grant execute on function public.upsert_sales_partner_merchant_material(uuid, text, text, text, text, uuid) to authenticated;
grant execute on function public.upsert_sales_partner_merchant_learning_item(uuid, text, text, text, text, uuid) to authenticated;

commit;
