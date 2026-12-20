-- Platform organization administrator invite V1
-- Candidate only. Do not apply without exact owner YES.
-- Persists a pending invitation on the existing employee invitation contract.
-- Does not send email, create auth users, grant Kompis Bedrift, or call invite_organization_user.

create table if not exists public.platform_organization_admin_invites (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id),
  organization_id uuid not null,
  invitation_id uuid,
  email text not null,
  org_role text not null check (org_role in ('owner', 'administrator')),
  idempotency_key text not null,
  internal_reason text not null,
  actor_auth_user_id uuid not null,
  result text not null check (result in ('invited', 'idempotent_replay')),
  created_at timestamptz not null default now(),
  constraint platform_organization_admin_invites_key_uniq unique (idempotency_key)
);

alter table public.platform_organization_admin_invites enable row level security;
revoke all on table public.platform_organization_admin_invites from public, anon, authenticated;

create or replace function public.invite_platform_portal_organization_admin(
  p_customer_id uuid,
  p_email text,
  p_role text,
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
  v_email text;
  v_role text;
  v_reason text;
  v_key text;
  v_existing public.platform_organization_admin_invites%rowtype;
  v_pending uuid;
  v_member uuid;
  v_profile_id uuid;
  v_invitation_id uuid;
  v_token text;
  v_audit_id uuid;
begin
  if not public.is_platform_admin() then
    raise exception 'forbidden: platform_admin required' using errcode = 'P0001';
  end if;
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

  v_email := lower(btrim(coalesce(p_email, '')));
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'invalid_email' using errcode = 'P0001';
  end if;
  v_role := lower(btrim(coalesce(p_role, '')));
  if v_role not in ('owner', 'administrator') then
    raise exception 'invalid_role' using errcode = 'P0001';
  end if;

  select * into v_existing
  from public.platform_organization_admin_invites
  where idempotency_key = v_key;
  if found then
    return jsonb_build_object(
      'ok', true,
      'result', 'idempotent_replay',
      'customer_id', v_existing.customer_id,
      'invitation_id', v_existing.invitation_id,
      'email', v_existing.email,
      'role', v_existing.org_role,
      'status', 'pending',
      'delivery_connected', false,
      'email_sent', false,
      'membership_written', false
    );
  end if;

  select * into v_customer from public.customers where id = p_customer_id;
  if not found then
    raise exception 'customer_not_found' using errcode = 'P0001';
  end if;
  if lower(coalesce(v_customer.status, '')) in ('disabled', 'suspended', 'cancelled', 'canceled', 'removed') then
    raise exception 'tenant_inactive' using errcode = 'P0001';
  end if;

  select u.id into v_member
  from public.users u
  join auth.users au on au.id = u.auth_user_id
  where u.company_id = v_customer.company_id
    and lower(btrim(coalesce(au.email, ''))) = v_email
  limit 1;
  if v_member is not null then
    raise exception 'already_member' using errcode = 'P0001';
  end if;

  select i.id into v_pending
  from public.organization_employee_invitations i
  where i.organization_id = p_customer_id
    and lower(btrim(i.email)) = v_email
    and i.status = 'pending'
    and i.expires_at > now()
  limit 1;
  if v_pending is not null then
    raise exception 'duplicate_pending_invite' using errcode = 'P0001';
  end if;

  insert into public.organization_employee_profiles (
    organization_id, full_name, email, org_role, employee_status, start_date, lifecycle_stage
  ) values (
    p_customer_id,
    split_part(v_email, '@', 1),
    v_email,
    v_role,
    'pending_invitation',
    current_date,
    'invited'
  )
  returning id into v_profile_id;

  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  -- Token is hashed only. Delivery remains disconnected until a separate mail YES.

  insert into public.organization_employee_invitations (
    organization_id, employee_profile_id, email, full_name, org_role,
    setup_token_hash, status, expires_at, preferred_language,
    assigned_domain_ids, assigned_pack_keys
  ) values (
    p_customer_id,
    v_profile_id,
    v_email,
    split_part(v_email, '@', 1),
    v_role,
    encode(extensions.digest(v_token, 'sha256'), 'hex'),
    'pending',
    now() + interval '7 days',
    'en',
    '[]'::jsonb,
    '[]'::jsonb
  )
  returning id into v_invitation_id;

  insert into public.platform_organization_admin_invites (
    customer_id, organization_id, invitation_id, email, org_role,
    idempotency_key, internal_reason, actor_auth_user_id, result
  ) values (
    p_customer_id, p_customer_id, v_invitation_id, v_email, v_role,
    v_key, v_reason, v_actor, 'invited'
  );

  v_audit_id := public.record_platform_admin_audit_event(
    p_action_type := 'platform_organization_admin_invited',
    p_target_type := 'customer',
    p_target_id := p_customer_id::text,
    p_metadata := jsonb_build_object(
      'invitation_id', v_invitation_id,
      'role', v_role,
      'internal_reason', v_reason,
      'idempotency_key', v_key,
      'email_sent', false,
      'membership_written', false,
      'kompis_bedrift_granted', false
    )
  );

  return jsonb_build_object(
    'ok', true,
    'result', 'invited',
    'customer_id', p_customer_id,
    'invitation_id', v_invitation_id,
    'email', v_email,
    'role', v_role,
    'status', 'pending',
    'delivery_connected', false,
    'email_sent', false,
    'membership_written', false,
    'audit_id', v_audit_id
  );
end;
$$;

revoke all on function public.invite_platform_portal_organization_admin(
  uuid, text, text, boolean, text, text
) from public, anon;
grant execute on function public.invite_platform_portal_organization_admin(
  uuid, text, text, boolean, text, text
) to authenticated;
