-- Platform customer legal identity write V1
-- Candidate only. Do not apply without exact owner YES.
-- Updates legal company name and organization number on the canonical customer graph.
-- Does not rewrite issued invoices, auth identities, billing snapshots, or memberships.

create table if not exists public.platform_customer_legal_identity_writes (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id),
  organization_id uuid not null,
  idempotency_key text not null,
  previous_legal_name text,
  new_legal_name text,
  previous_organization_number text,
  new_organization_number text,
  country_code text,
  internal_reason text not null,
  actor_auth_user_id uuid not null,
  result text not null check (result in ('updated', 'idempotent_replay')),
  created_at timestamptz not null default now(),
  constraint platform_customer_legal_identity_writes_key_uniq unique (idempotency_key)
);

create index if not exists platform_customer_legal_identity_writes_customer_idx
  on public.platform_customer_legal_identity_writes (customer_id, created_at desc);

alter table public.platform_customer_legal_identity_writes enable row level security;
revoke all on table public.platform_customer_legal_identity_writes from public, anon, authenticated;

create or replace function public.update_platform_portal_customer_legal_identity(
  p_customer_id uuid,
  p_legal_name text,
  p_organization_number text,
  p_expected_legal_name text,
  p_expected_organization_number text,
  p_confirmation boolean,
  p_internal_reason text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_customer public.customers%rowtype;
  v_org public.organizations%rowtype;
  v_profile public.organization_registration_profiles%rowtype;
  v_pay_country text;
  v_country text;
  v_legal text;
  v_org_number text;
  v_expected_legal text;
  v_expected_org text;
  v_reason text;
  v_key text;
  v_existing public.platform_customer_legal_identity_writes%rowtype;
  v_conflict uuid;
  v_prev_legal text;
  v_prev_org text;
  v_audit_id uuid;
begin
  perform public._platform_require_high_risk_write();

  if p_customer_id is null then
    raise exception 'customer_not_found' using errcode = 'P0001';
  end if;
  if coalesce(p_confirmation, false) is not true then
    raise exception 'confirmation_required' using errcode = 'P0001';
  end if;

  v_reason := nullif(btrim(coalesce(p_internal_reason, '')), '');
  if v_reason is null or char_length(v_reason) < 3 or char_length(v_reason) > 500 then
    raise exception 'invalid_internal_reason' using errcode = 'P0001';
  end if;

  v_key := nullif(btrim(coalesce(p_idempotency_key, '')), '');
  if v_key is null or char_length(v_key) < 8 or char_length(v_key) > 128 then
    raise exception 'invalid_idempotency_key' using errcode = 'P0001';
  end if;

  select * into v_existing
  from public.platform_customer_legal_identity_writes
  where idempotency_key = v_key;
  if found then
    return jsonb_build_object(
      'ok', true,
      'result', 'idempotent_replay',
      'customer_id', v_existing.customer_id,
      'previous', jsonb_build_object(
        'legal_name', v_existing.previous_legal_name,
        'organization_number', v_existing.previous_organization_number
      ),
      'next', jsonb_build_object(
        'legal_name', v_existing.new_legal_name,
        'organization_number', v_existing.new_organization_number
      ),
      'audit_id', v_existing.id
    );
  end if;

  select * into v_customer from public.customers where id = p_customer_id;
  if not found then
    raise exception 'customer_not_found' using errcode = 'P0001';
  end if;
  select * into v_org from public.organizations where id = p_customer_id;
  select * into v_profile
  from public.organization_registration_profiles
  where customer_id = p_customer_id
  limit 1;
  select upper(nullif(btrim(coalesce(pp.country, '')), ''))
    into v_pay_country
  from public.payment_profiles pp
  where pp.customer_id = p_customer_id
  limit 1;

  v_country := coalesce(
    upper(nullif(btrim(coalesce(v_profile.organization_country, '')), '')),
    v_pay_country
  );
  v_prev_legal := coalesce(
    nullif(btrim(coalesce(v_customer.company_name, '')), ''),
    nullif(btrim(coalesce(v_org.name, '')), ''),
    nullif(btrim(coalesce(v_profile.company_name, '')), '')
  );
  v_prev_org := coalesce(
    nullif(btrim(coalesce(v_customer.organization_number, '')), ''),
    nullif(btrim(coalesce(v_profile.organization_number, '')), '')
  );

  v_expected_legal := nullif(btrim(coalesce(p_expected_legal_name, '')), '');
  v_expected_org := nullif(btrim(coalesce(p_expected_organization_number, '')), '');
  if coalesce(v_expected_legal, '') is distinct from coalesce(v_prev_legal, '')
     or coalesce(v_expected_org, '') is distinct from coalesce(v_prev_org, '') then
    raise exception 'legal_identity_conflict' using errcode = 'P0001';
  end if;

  v_legal := nullif(btrim(coalesce(p_legal_name, '')), '');
  if v_legal is null or char_length(v_legal) < 2 or char_length(v_legal) > 200 then
    raise exception 'invalid_legal_name' using errcode = 'P0001';
  end if;

  v_org_number := nullif(btrim(coalesce(p_organization_number, '')), '');
  if v_org_number is not null then
    if v_country = 'NO' then
      v_org_number := regexp_replace(v_org_number, '\D', '', 'g');
      if char_length(v_org_number) <> 9 then
        raise exception 'invalid_organization_number' using errcode = 'P0001';
      end if;
    elsif char_length(v_org_number) < 2 or char_length(v_org_number) > 64 then
      raise exception 'invalid_organization_number' using errcode = 'P0001';
    end if;

    select c.id into v_conflict
    from public.customers c
    left join public.organization_registration_profiles rp on rp.customer_id = c.id
    where c.id <> p_customer_id
      and nullif(btrim(coalesce(c.organization_number, '')), '') is not null
      and (
        (v_country = 'NO' and regexp_replace(c.organization_number, '\D', '', 'g') = v_org_number)
        or (coalesce(v_country, '') <> 'NO' and btrim(c.organization_number) = v_org_number)
      )
      and (
        v_country is null
        or upper(nullif(btrim(coalesce(rp.organization_country, '')), '')) is null
        or upper(nullif(btrim(coalesce(rp.organization_country, '')), '')) = v_country
      )
    limit 1;
    if v_conflict is not null then
      raise exception 'duplicate_organization_number' using errcode = 'P0001';
    end if;
  end if;

  update public.customers
  set
    company_name = v_legal,
    organization_number = v_org_number,
    updated_at = now()
  where id = p_customer_id;

  if v_org.id is not null then
    update public.organizations
    set name = v_legal, updated_at = now()
    where id = p_customer_id;
  end if;

  if v_profile.id is not null then
    update public.organization_registration_profiles
    set
      company_name = v_legal,
      organization_number = v_org_number,
      updated_at = now()
    where id = v_profile.id;
  end if;

  insert into public.platform_customer_legal_identity_writes (
    customer_id,
    organization_id,
    idempotency_key,
    previous_legal_name,
    new_legal_name,
    previous_organization_number,
    new_organization_number,
    country_code,
    internal_reason,
    actor_auth_user_id,
    result
  ) values (
    p_customer_id,
    p_customer_id,
    v_key,
    v_prev_legal,
    v_legal,
    v_prev_org,
    v_org_number,
    v_country,
    v_reason,
    v_actor,
    'updated'
  )
  returning * into v_existing;

  v_audit_id := public.record_platform_admin_audit_event(
    p_action_type := 'platform_customer_legal_identity_updated',
    p_target_type := 'customer',
    p_target_id := p_customer_id::text,
    p_metadata := jsonb_build_object(
      'previous_legal_name', v_prev_legal,
      'new_legal_name', v_legal,
      'previous_organization_number', v_prev_org,
      'new_organization_number', v_org_number,
      'country_code', v_country,
      'internal_reason', v_reason,
      'idempotency_key', v_key,
      'invoices_unchanged', true,
      'auth_unchanged', true
    )
  );

  return jsonb_build_object(
    'ok', true,
    'result', 'updated',
    'customer_id', p_customer_id,
    'previous', jsonb_build_object(
      'legal_name', v_prev_legal,
      'organization_number', v_prev_org
    ),
    'next', jsonb_build_object(
      'legal_name', v_legal,
      'organization_number', v_org_number
    ),
    'audit_id', coalesce(v_audit_id, v_existing.id)
  );
end;
$$;

revoke all on function public.update_platform_portal_customer_legal_identity(
  uuid, text, text, text, text, boolean, text, text
) from public, anon;
grant execute on function public.update_platform_portal_customer_legal_identity(
  uuid, text, text, text, text, boolean, text, text
) to authenticated;
