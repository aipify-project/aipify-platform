-- PUBLIC SELLER APPLICATION DECIDE AND LINK GATE V4.1
-- Corrects the V4 writer against the live Core status checks.
-- Do NOT apply without exact owner YES. Nondestructive.
-- Does not send email, restore cancelled customers, grant certification, or open sales on approval alone.
-- Does not create a second identity registry.

alter table public.growth_partner_app_profiles
  drop constraint if exists growth_partner_app_profiles_partner_status_check;
alter table public.growth_partner_app_profiles
  add constraint growth_partner_app_profiles_partner_status_check
  check (partner_status in (
    'certification_required',
    'pending',
    'registered',
    'under_review',
    'needs_information',
    'approved',
    'rejected',
    'certified',
    'active',
    'suspended',
    'inactive'
  ));

create or replace function public.decide_platform_public_seller_application(
  p_profile_id uuid,
  p_status text,
  p_reason text default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.growth_partner_app_profiles%rowtype;
  v_status text := lower(btrim(coalesce(p_status, '')));
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_key text := nullif(btrim(coalesce(p_idempotency_key, '')), '');
  v_prev text;
  v_customer_number text;
  v_customer_status text;
  v_customer_name text;
  v_allowed boolean := false;
begin
  perform public._ppsf258_require_platform_access();

  if p_profile_id is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_profile');
  end if;

  if v_status not in ('under_review', 'needs_information', 'approved', 'rejected', 'suspended') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_status');
  end if;

  if v_status in ('rejected', 'needs_information', 'suspended')
     and (v_reason is null or char_length(v_reason) < 3 or char_length(v_reason) > 500) then
    return jsonb_build_object('ok', false, 'reason', 'reason_required');
  end if;

  select * into v_row
  from public.growth_partner_app_profiles
  where id = p_profile_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  v_prev := lower(btrim(coalesce(v_row.partner_status, '')));

  if v_key is not null
     and coalesce(v_row.profile_metadata->>'last_decision_idempotency_key', '') = v_key
     and v_prev is not distinct from v_status then
    select c.customer_number into v_customer_number
    from public.customers c
    where c.id = v_row.organization_id
    limit 1;
    return jsonb_build_object(
      'ok', true,
      'unchanged', true,
      'profile_id', v_row.id,
      'organization_id', v_row.organization_id,
      'partner_status', v_row.partner_status,
      'previous_status', v_prev,
      'certification_status', v_row.certification_status,
      'application_reference', 'SEL-' || upper(substr(replace(v_row.id::text, '-', ''), 1, 8)),
      'customer_number', v_customer_number,
      'idempotency_key', v_key
    );
  end if;

  if v_prev is not distinct from v_status then
    select c.customer_number into v_customer_number
    from public.customers c
    where c.id = v_row.organization_id
    limit 1;
    return jsonb_build_object(
      'ok', true,
      'unchanged', true,
      'profile_id', v_row.id,
      'organization_id', v_row.organization_id,
      'partner_status', v_row.partner_status,
      'previous_status', v_prev,
      'certification_status', v_row.certification_status,
      'application_reference', 'SEL-' || upper(substr(replace(v_row.id::text, '-', ''), 1, 8)),
      'customer_number', v_customer_number,
      'idempotency_key', v_key
    );
  end if;

  if v_prev in ('certification_required', 'pending', 'registered', 'under_review', 'needs_information')
     and v_status in ('under_review', 'needs_information', 'approved', 'rejected') then
    v_allowed := true;
  elsif v_prev in ('approved', 'certified', 'active')
     and v_status in ('needs_information', 'suspended') then
    v_allowed := true;
  elsif v_prev = 'suspended' and v_status = 'approved' then
    v_allowed := true;
  end if;

  if not v_allowed then
    return jsonb_build_object('ok', false, 'reason', 'invalid_transition', 'previous_status', v_prev);
  end if;

  if v_status = 'approved' then
    select c.customer_number, c.status, c.company_name
      into v_customer_number, v_customer_status, v_customer_name
    from public.customers c
    where c.id = v_row.organization_id
    limit 1;
    if not found
       or coalesce(v_customer_status, '') in ('cancelled', 'archived', 'suspended', 'deleted')
       or coalesce(v_customer_name, '') like '[removed]%' then
      return jsonb_build_object('ok', false, 'reason', 'customer_registry_unavailable');
    end if;
  end if;

  update public.growth_partner_app_profiles
  set partner_status = v_status,
      profile_metadata = coalesce(profile_metadata, '{}'::jsonb)
        || jsonb_build_object(
          'last_decision_status', v_status,
          'last_decision_reason', v_reason,
          'last_decision_at', timezone('utc', now()),
          'last_decision_idempotency_key', v_key
        ),
      updated_at = timezone('utc', now())
  where id = v_row.id
  returning * into v_row;

  perform public._gp455_log(
    v_row.id,
    v_row.organization_id,
    'platform_application_decision',
    'Platform decided public seller application',
    jsonb_build_object(
      'previous_status', v_prev,
      'partner_status', v_row.partner_status,
      'certification_status', v_row.certification_status,
      'reason_present', v_reason is not null
    )
  );

  select c.customer_number into v_customer_number
  from public.customers c
  where c.id = v_row.organization_id
  limit 1;

  return jsonb_build_object(
    'ok', true,
    'unchanged', false,
    'profile_id', v_row.id,
    'organization_id', v_row.organization_id,
    'partner_status', v_row.partner_status,
    'previous_status', v_prev,
    'certification_status', v_row.certification_status,
    'application_reference', 'SEL-' || upper(substr(replace(v_row.id::text, '-', ''), 1, 8)),
    'customer_number', v_customer_number,
    'reason', v_reason,
    'idempotency_key', v_key
  );
end;
$$;

revoke all on function public.decide_platform_public_seller_application(uuid, text, text, text)
  from public, anon;
grant execute on function public.decide_platform_public_seller_application(uuid, text, text, text)
  to authenticated;

create or replace function public.resolve_growth_partner_public_link(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_row record;
  v_status text;
  v_cert text;
  v_customer_status text;
  v_customer_name text;
  v_organization_id uuid;
  v_auth_user_id uuid;
  v_partner_id uuid;
  v_partner_status text;
begin
  select * into v_row from public._gp455a_resolve_slug(p_slug) limit 1;
  if v_row.profile_id is null then
    return jsonb_build_object('found', false, 'error', 'Partner link not found');
  end if;
  if v_row.link_status <> 'active' then
    return jsonb_build_object('found', false, 'error', 'Partner link disabled');
  end if;

  select g.partner_status, g.certification_status, g.auth_user_id, g.organization_id, c.status, c.company_name
    into v_status, v_cert, v_auth_user_id, v_organization_id, v_customer_status, v_customer_name
  from public.growth_partner_app_profiles g
  left join public.customers c on c.id = g.organization_id
  where g.id = v_row.profile_id;

  if v_organization_id is null
     or not exists (select 1 from public.customers c where c.id = v_organization_id) then
    return jsonb_build_object('found', false, 'error', 'Partner link not found');
  end if;

  if coalesce(v_customer_status, '') in ('cancelled', 'archived', 'suspended', 'deleted')
     or coalesce(v_customer_name, '') like '[removed]%' then
    return jsonb_build_object('found', false, 'error', 'Partner link not found');
  end if;

  if coalesce(v_status, '') not in ('approved', 'certified', 'active') then
    return jsonb_build_object('found', false, 'error', 'Partner link not found');
  end if;

  if coalesce(v_cert, '') not in ('passed', 'certified', 'verified') then
    return jsonb_build_object('found', false, 'error', 'Partner link not found');
  end if;

  if v_auth_user_id is null then
    return jsonb_build_object('found', false, 'error', 'Partner link not found');
  end if;

  select p.id, p.status
    into v_partner_id, v_partner_status
  from public.csp_partner_profiles p
  where p.auth_user_id = v_auth_user_id
  limit 1;

  if v_partner_id is null
     or coalesce(v_partner_status, '') not in ('certified', 'active') then
    return jsonb_build_object('found', false, 'error', 'Partner link not found');
  end if;

  if not exists (
    select 1
    from public.csp_product_certifications c
    where c.partner_id = v_partner_id
      and c.status = 'passed'
  ) then
    return jsonb_build_object('found', false, 'error', 'Partner link not found');
  end if;

  return jsonb_build_object(
    'found', true,
    'profile_id', v_row.profile_id,
    'partner_public_id', v_row.partner_public_id,
    'slug', v_row.slug,
    'partner_name', v_row.full_name,
    'partner_company', v_row.company_name,
    'partner_url', public._gp455a_build_partner_url(v_row.slug)
  );
end;
$$;

grant execute on function public.resolve_growth_partner_public_link(text) to anon, authenticated;
