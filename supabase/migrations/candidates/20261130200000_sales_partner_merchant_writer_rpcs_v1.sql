-- CANDIDATE ONLY — do not apply without exact owner YES naming this file + SHA256.
-- Merchant Sales Partner writer RPCs: recruitment draft/publish/unpublish + commission rule versioning.
-- Depends: 20261130150000 schema (or 30120000 subset) + LIVE _sp_branding_resolve_organization
--          + LIVE _sp_branding_assert_write_actor (prefer dual-membership fix 30133000 first).
-- Does NOT flip APP flags. Does NOT email. Does NOT credit live orders.
-- Growth Partners (CSP) commission / materials tables are never written.
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw

begin;

do $preflight$
begin
  if to_regclass('public.sales_partner_recruitment_landings') is null then
    raise exception 'dependency_missing_sales_partner_recruitment_landings' using errcode = 'P0001';
  end if;
  if to_regclass('public.sales_partner_merchant_commission_rules') is null then
    raise exception 'dependency_missing_sales_partner_merchant_commission_rules' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_branding_resolve_organization()') is null then
    raise exception 'dependency_missing__sp_branding_resolve_organization' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_branding_assert_write_actor(uuid)') is null then
    raise exception 'dependency_missing__sp_branding_assert_write_actor' using errcode = 'P0001';
  end if;
end
$preflight$;

alter table public.sales_partner_recruitment_landings
  add column if not exists locale_versions jsonb not null default '{}'::jsonb;

create or replace function public._sp_merchant_resolve_tenant_commercial_program(p_org uuid)
returns uuid
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_program uuid;
begin
  if p_org is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select p.id into v_program
  from public.sales_partner_programs p
  join public.sales_partner_program_licenses l on l.id = p.license_id
  where p.owner_tenant_id = p_org
    and p.kind = 'tenant_commercial'
    and p.active is true
    and l.status in ('active', 'grace_period')
    and (l.expires_at is null or l.expires_at > now())
  order by p.created_at asc
  limit 1;

  if v_program is null then
    raise exception 'tenant_commercial license inactive' using errcode = '42501';
  end if;

  return v_program;
end;
$function$;

create or replace function public.get_sales_partner_recruitment_landing(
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
  v_row public.sales_partner_recruitment_landings%rowtype;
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

  select * into v_row
  from public.sales_partner_recruitment_landings r
  where r.owner_tenant_id = v_org
    and r.program_id = v_program
  limit 1;

  if not found then
    return jsonb_build_object(
      'ok', true,
      'found', false,
      'persisted', false,
      'owner_tenant_id', v_org,
      'program_id', v_program,
      'landing', null
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'found', true,
    'persisted', true,
    'owner_tenant_id', v_org,
    'program_id', v_program,
    'landing', jsonb_build_object(
      'id', v_row.id,
      'slug', v_row.slug,
      'status', v_row.status,
      'company_display_name', v_row.company_display_name,
      'program_display_name', v_row.program_display_name,
      'headline', v_row.headline,
      'intro', v_row.intro,
      'benefits_text', v_row.benefits_text,
      'support_contact', v_row.support_contact,
      'destination_website_url', v_row.destination_website_url,
      'terms_url', v_row.terms_url,
      'privacy_url', v_row.privacy_url,
      'logo_path', v_row.logo_path,
      'locale_versions', coalesce(v_row.locale_versions, '{}'::jsonb),
      'published_at', v_row.published_at,
      'updated_at', v_row.updated_at,
      'public_path', case
        when v_row.status = 'published' and v_row.slug is not null
          then '/join/' || v_row.slug
        else null
      end
    )
  );
end;
$function$;

create or replace function public.upsert_sales_partner_recruitment_landing(
  p_program_key text,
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
  p_locale_versions jsonb,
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
  v_row public.sales_partner_recruitment_landings%rowtype;
  v_slug text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key', 'persisted', false);
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  if nullif(trim(p_company_display_name), '') is null
     or nullif(trim(p_program_display_name), '') is null
     or nullif(trim(p_headline), '') is null
     or nullif(trim(p_intro), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'required_fields_missing', 'persisted', false);
  end if;

  v_slug := nullif(
    lower(regexp_replace(coalesce(p_slug_candidate, ''), '[^a-z0-9-]+', '-', 'g')),
    ''
  );
  v_slug := nullif(regexp_replace(coalesce(v_slug, ''), '(^-+|-+$)', '', 'g'), '');

  insert into public.sales_partner_recruitment_landings (
    program_id, owner_tenant_id, slug, status,
    company_display_name, program_display_name, headline, intro, benefits_text,
    support_contact, destination_website_url, terms_url, privacy_url, logo_path,
    locale_versions, updated_at
  ) values (
    v_program, v_org, v_slug, 'draft',
    trim(p_company_display_name), trim(p_program_display_name),
    trim(p_headline), trim(p_intro), coalesce(trim(p_benefits_text), ''),
    nullif(trim(p_support_contact), ''), nullif(trim(p_destination_website_url), ''),
    nullif(trim(p_terms_url), ''), nullif(trim(p_privacy_url), ''),
    nullif(trim(p_logo_path), ''),
    coalesce(p_locale_versions, '{}'::jsonb), now()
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
    locale_versions = excluded.locale_versions,
    slug = case
      when sales_partner_recruitment_landings.status = 'published'
        then sales_partner_recruitment_landings.slug
      else excluded.slug
    end,
    updated_at = now()
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', nullif(trim(p_idempotency_key), ''),
    'landing', jsonb_build_object(
      'id', v_row.id,
      'slug', v_row.slug,
      'status', v_row.status,
      'company_display_name', v_row.company_display_name,
      'program_display_name', v_row.program_display_name,
      'headline', v_row.headline,
      'intro', v_row.intro,
      'benefits_text', v_row.benefits_text,
      'support_contact', v_row.support_contact,
      'destination_website_url', v_row.destination_website_url,
      'terms_url', v_row.terms_url,
      'privacy_url', v_row.privacy_url,
      'logo_path', v_row.logo_path,
      'locale_versions', coalesce(v_row.locale_versions, '{}'::jsonb),
      'public_path', case
        when v_row.status = 'published' and v_row.slug is not null
          then '/join/' || v_row.slug
        else null
      end,
      'updated_at', v_row.updated_at
    )
  );
end;
$function$;

create or replace function public.publish_sales_partner_recruitment_landing(
  p_program_key text,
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
  v_key text;
  v_program uuid;
  v_row public.sales_partner_recruitment_landings%rowtype;
  v_slug text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if p_confirmation is not true then
    return jsonb_build_object('ok', false, 'reason', 'confirmation_required', 'persisted', false);
  end if;

  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key', 'persisted', false);
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  select * into v_row
  from public.sales_partner_recruitment_landings r
  where r.owner_tenant_id = v_org and r.program_id = v_program
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'landing_not_found', 'persisted', false);
  end if;

  if nullif(trim(v_row.headline), '') is null or nullif(trim(v_row.intro), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'incomplete_draft', 'persisted', false);
  end if;

  v_slug := coalesce(
    nullif(trim(v_row.slug), ''),
    lower(substr(replace(v_org::text, '-', ''), 1, 12))
  );

  update public.sales_partner_recruitment_landings
  set
    status = 'published',
    slug = v_slug,
    published_snapshot = jsonb_build_object(
      'company_display_name', company_display_name,
      'program_display_name', program_display_name,
      'headline', headline,
      'intro', intro,
      'benefits_text', benefits_text,
      'locale_versions', locale_versions,
      'published_by', auth.uid(),
      'published_at', now()
    ),
    published_at = now(),
    updated_at = now()
  where id = v_row.id
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', nullif(trim(p_idempotency_key), ''),
    'landing', jsonb_build_object(
      'id', v_row.id,
      'slug', v_row.slug,
      'status', v_row.status,
      'public_path', '/join/' || v_row.slug,
      'published_at', v_row.published_at
    )
  );
end;
$function$;

create or replace function public.unpublish_sales_partner_recruitment_landing(
  p_program_key text,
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
  v_key text;
  v_program uuid;
  v_row public.sales_partner_recruitment_landings%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if p_confirmation is not true then
    return jsonb_build_object('ok', false, 'reason', 'confirmation_required', 'persisted', false);
  end if;

  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key', 'persisted', false);
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  update public.sales_partner_recruitment_landings
  set status = 'unpublished', updated_at = now()
  where owner_tenant_id = v_org and program_id = v_program
  returning * into v_row;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'landing_not_found', 'persisted', false);
  end if;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', nullif(trim(p_idempotency_key), ''),
    'landing', jsonb_build_object(
      'id', v_row.id,
      'slug', v_row.slug,
      'status', v_row.status,
      'public_path', null
    )
  );
end;
$function$;

create or replace function public.upsert_sales_partner_merchant_commission_rule(
  p_program_key text,
  p_mode text,
  p_fixed_amount_minor bigint,
  p_currency text,
  p_percent_basis_points integer,
  p_approval_delay_days integer,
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
  v_mode text;
  v_row public.sales_partner_merchant_commission_rules%rowtype;
  v_effective timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key', 'persisted', false);
  end if;

  v_mode := lower(trim(coalesce(p_mode, '')));
  if v_mode not in ('fixed', 'percent') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_mode', 'persisted', false);
  end if;

  if v_mode = 'fixed' then
    if p_fixed_amount_minor is null or p_fixed_amount_minor <= 0 then
      return jsonb_build_object('ok', false, 'reason', 'fixed_amount_required', 'persisted', false);
    end if;
    if nullif(trim(p_currency), '') is null or char_length(trim(p_currency)) <> 3 then
      return jsonb_build_object('ok', false, 'reason', 'currency_required', 'persisted', false);
    end if;
  else
    if p_percent_basis_points is null
       or p_percent_basis_points <= 0
       or p_percent_basis_points > 10000 then
      return jsonb_build_object('ok', false, 'reason', 'percent_out_of_bounds', 'persisted', false);
    end if;
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  insert into public.sales_partner_merchant_commission_rules (
    program_id, owner_tenant_id, mode, fixed_amount_minor, currency,
    percent_basis_points, approval_delay_days, effective_from
  ) values (
    v_program, v_org, v_mode,
    case when v_mode = 'fixed' then p_fixed_amount_minor else null end,
    case when v_mode = 'fixed' then upper(trim(p_currency)) else nullif(upper(trim(coalesce(p_currency, ''))), '') end,
    case when v_mode = 'percent' then p_percent_basis_points else null end,
    p_approval_delay_days,
    v_effective
  )
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', nullif(trim(p_idempotency_key), ''),
    'rule', jsonb_build_object(
      'id', v_row.id,
      'mode', v_row.mode,
      'fixed_amount_minor', v_row.fixed_amount_minor,
      'currency', v_row.currency,
      'percent_basis_points', v_row.percent_basis_points,
      'approval_delay_days', v_row.approval_delay_days,
      'effective_from', v_row.effective_from
    )
  );
end;
$function$;

revoke all on function public._sp_merchant_resolve_tenant_commercial_program(uuid) from public, anon, authenticated;
revoke all on function public.get_sales_partner_recruitment_landing(text) from public, anon, authenticated;
revoke all on function public.upsert_sales_partner_recruitment_landing(
  text, text, text, text, text, text, text, text, text, text, text, text, jsonb, text
) from public, anon, authenticated;
revoke all on function public.publish_sales_partner_recruitment_landing(text, boolean, text)
  from public, anon, authenticated;
revoke all on function public.unpublish_sales_partner_recruitment_landing(text, boolean, text)
  from public, anon, authenticated;
revoke all on function public.upsert_sales_partner_merchant_commission_rule(
  text, text, bigint, text, integer, integer, text
) from public, anon, authenticated;

grant execute on function public.get_sales_partner_recruitment_landing(text) to authenticated;
grant execute on function public.upsert_sales_partner_recruitment_landing(
  text, text, text, text, text, text, text, text, text, text, text, text, jsonb, text
) to authenticated;
grant execute on function public.publish_sales_partner_recruitment_landing(text, boolean, text)
  to authenticated;
grant execute on function public.unpublish_sales_partner_recruitment_landing(text, boolean, text)
  to authenticated;
grant execute on function public.upsert_sales_partner_merchant_commission_rule(
  text, text, bigint, text, integer, integer, text
) to authenticated;

commit;
