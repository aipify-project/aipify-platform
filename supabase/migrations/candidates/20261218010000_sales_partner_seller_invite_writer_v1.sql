-- CANDIDATE ONLY — do not apply without exact owner YES naming this file + SHA256.
-- Seller invitation writer for tenant_commercial Sales Partner programs.
-- Persists pending invitations + hashed one-time tokens. Does NOT send email.
-- Transport / outbox send remains a separate YES.
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw
-- Depends: sales_partner_programs, sales_partner_program_memberships,
--          assert_sales_partner_seller_capacity,
--          _sp_merchant_resolve_tenant_commercial_program,
--          _sp_branding_resolve_organization, _sp_branding_assert_write_actor

begin;

do $preflight$
begin
  if to_regclass('public.sales_partner_programs') is null then
    raise exception 'dependency_missing_sales_partner_programs' using errcode = 'P0001';
  end if;
  if to_regclass('public.sales_partner_program_memberships') is null then
    raise exception 'dependency_missing_sales_partner_program_memberships' using errcode = 'P0001';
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
  if to_regprocedure('public.assert_sales_partner_seller_capacity(uuid)') is null then
    raise exception 'dependency_missing_assert_sales_partner_seller_capacity' using errcode = 'P0001';
  end if;
end
$preflight$;

create table if not exists public.sales_partner_seller_invitations (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.sales_partner_programs (id),
  owner_tenant_id uuid not null,
  invitee_email text not null,
  invitee_full_name text,
  personal_message text,
  token_hash text not null,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'expired', 'revoked', 'delivery_failed')),
  delivery_status text not null default 'not_sent'
    check (delivery_status in ('not_sent', 'queued', 'sent', 'failed')),
  invited_by uuid,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  accepted_user_id uuid,
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_tenant_id, idempotency_key)
);

create unique index if not exists sales_partner_seller_invitations_pending_email_uidx
  on public.sales_partner_seller_invitations (owner_tenant_id, program_id, lower(invitee_email))
  where status = 'pending';

create index if not exists sales_partner_seller_invitations_program_status_idx
  on public.sales_partner_seller_invitations (program_id, status, created_at desc);

create unique index if not exists sales_partner_seller_invitations_token_hash_uidx
  on public.sales_partner_seller_invitations (token_hash);

revoke all on table public.sales_partner_seller_invitations from public, anon, authenticated;

create or replace function public.create_sales_partner_seller_invitation(
  p_email text,
  p_full_name text default null,
  p_personal_message text default null,
  p_token_hash text default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_program uuid;
  v_email text;
  v_name text;
  v_message text;
  v_hash text;
  v_key text;
  v_capacity jsonb;
  v_existing public.sales_partner_seller_invitations%rowtype;
  v_id uuid;
  v_expires timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  v_email := lower(trim(coalesce(p_email, '')));
  if v_email = '' or position('@' in v_email) = 0 or char_length(v_email) > 320 then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'invalid_email');
  end if;

  v_hash := nullif(trim(coalesce(p_token_hash, '')), '');
  if v_hash is null or char_length(v_hash) < 32 then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'invalid_token_hash');
  end if;

  v_key := nullif(trim(coalesce(p_idempotency_key, '')), '');
  if v_key is null or char_length(v_key) > 128 then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'invalid_idempotency_key');
  end if;

  v_name := nullif(left(trim(coalesce(p_full_name, '')), 120), '');
  v_message := nullif(left(trim(coalesce(p_personal_message, '')), 500), '');

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  select * into v_existing
  from public.sales_partner_seller_invitations
  where owner_tenant_id = v_org
    and idempotency_key = v_key;

  if found then
    return jsonb_build_object(
      'ok', true,
      'persisted', true,
      'duplicate', true,
      'invitation_id', v_existing.id,
      'expires_at', v_existing.expires_at,
      'status', v_existing.status,
      'delivery_status', v_existing.delivery_status
    );
  end if;

  if exists (
    select 1
    from public.sales_partner_seller_invitations i
    where i.owner_tenant_id = v_org
      and i.program_id = v_program
      and lower(i.invitee_email) = v_email
      and i.status = 'pending'
      and i.expires_at > now()
  ) then
    return jsonb_build_object(
      'ok', false,
      'persisted', false,
      'reason', 'duplicate_pending_invitation'
    );
  end if;

  -- Published commission terms gate (table check when present).
  if to_regclass('public.sales_partner_seller_commission_terms_documents') is not null then
    if not exists (
      select 1
      from public.sales_partner_seller_commission_terms_documents t
      where t.program_id = v_program
        and t.status = 'published'
    ) then
      return jsonb_build_object(
        'ok', false,
        'persisted', false,
        'reason', 'terms_gate_blocked'
      );
    end if;
  end if;

  v_capacity := public.assert_sales_partner_seller_capacity(v_program);
  if coalesce((v_capacity ->> 'ok')::boolean, false) is not true then
    return jsonb_build_object(
      'ok', false,
      'persisted', false,
      'reason', 'capacity_reached',
      'capacity', v_capacity
    );
  end if;

  v_expires := now() + interval '14 days';

  insert into public.sales_partner_seller_invitations (
    program_id,
    owner_tenant_id,
    invitee_email,
    invitee_full_name,
    personal_message,
    token_hash,
    status,
    delivery_status,
    invited_by,
    expires_at,
    idempotency_key
  ) values (
    v_program,
    v_org,
    v_email,
    v_name,
    v_message,
    v_hash,
    'pending',
    'not_sent',
    auth.uid(),
    v_expires,
    v_key
  )
  returning id into v_id;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'duplicate', false,
    'invitation_id', v_id,
    'expires_at', v_expires,
    'status', 'pending',
    'delivery_status', 'not_sent'
  );
end;
$function$;

create or replace function public.revoke_sales_partner_seller_invitation(
  p_invitation_id uuid,
  p_confirmation boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_program uuid;
  v_row public.sales_partner_seller_invitations%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if coalesce(p_confirmation, false) is not true then
    return jsonb_build_object('ok', false, 'reason', 'confirmation_required');
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  select * into v_row
  from public.sales_partner_seller_invitations
  where id = p_invitation_id
    and owner_tenant_id = v_org
    and program_id = v_program
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'invitation_not_found');
  end if;

  if v_row.status is distinct from 'pending' then
    return jsonb_build_object('ok', false, 'reason', 'invitation_not_pending', 'status', v_row.status);
  end if;

  update public.sales_partner_seller_invitations
  set status = 'revoked',
      revoked_at = now(),
      updated_at = now()
  where id = v_row.id;

  return jsonb_build_object('ok', true, 'persisted', true, 'invitation_id', v_row.id, 'status', 'revoked');
end;
$function$;

create or replace function public.accept_sales_partner_seller_invitation(
  p_token_hash text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_hash text;
  v_row public.sales_partner_seller_invitations%rowtype;
  v_capacity jsonb;
  v_user uuid;
  v_membership_id uuid;
begin
  v_user := auth.uid();
  if v_user is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  v_hash := nullif(trim(coalesce(p_token_hash, '')), '');
  if v_hash is null then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'invalid_token_hash');
  end if;

  select * into v_row
  from public.sales_partner_seller_invitations
  where token_hash = v_hash
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'invitation_not_found');
  end if;

  if v_row.status = 'revoked' then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'invitation_revoked');
  end if;

  if v_row.status = 'accepted' then
    return jsonb_build_object(
      'ok', true,
      'persisted', true,
      'duplicate', true,
      'invitation_id', v_row.id,
      'status', 'accepted'
    );
  end if;

  if v_row.status is distinct from 'pending' or v_row.expires_at <= now() then
    update public.sales_partner_seller_invitations
    set status = 'expired', updated_at = now()
    where id = v_row.id and status = 'pending';
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'invitation_expired');
  end if;

  v_capacity := public.assert_sales_partner_seller_capacity(v_row.program_id);
  if coalesce((v_capacity ->> 'ok')::boolean, false) is not true then
    return jsonb_build_object(
      'ok', false,
      'persisted', false,
      'reason', 'capacity_reached',
      'capacity', v_capacity
    );
  end if;

  insert into public.sales_partner_program_memberships (
    program_id, seller_user_id, role, status
  ) values (
    v_row.program_id, v_user, 'seller', 'active'
  )
  on conflict (program_id, seller_user_id) do update set
    role = 'seller',
    status = 'active',
    updated_at = now()
  returning id into v_membership_id;

  update public.sales_partner_seller_invitations
  set status = 'accepted',
      accepted_at = now(),
      accepted_user_id = v_user,
      updated_at = now()
  where id = v_row.id;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'invitation_id', v_row.id,
    'membership_id', v_membership_id,
    'program_id', v_row.program_id,
    'status', 'accepted'
  );
end;
$function$;

create or replace function public.list_sales_partner_seller_invitations(
  p_status text default 'pending'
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
  v_status text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  v_status := nullif(lower(trim(coalesce(p_status, 'pending'))), '');
  if v_status is not null and v_status not in ('pending', 'accepted', 'expired', 'revoked', 'delivery_failed') then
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
        'id', i.id,
        'invitee_email', i.invitee_email,
        'invitee_full_name', i.invitee_full_name,
        'status', i.status,
        'delivery_status', i.delivery_status,
        'expires_at', i.expires_at,
        'created_at', i.created_at,
        'accepted_at', i.accepted_at,
        'revoked_at', i.revoked_at
      ) order by i.created_at desc)
      from public.sales_partner_seller_invitations i
      where i.owner_tenant_id = v_org
        and i.program_id = v_program
        and (v_status is null or i.status = v_status)
    ), '[]'::jsonb)
  );
end;
$function$;

revoke all on function public.create_sales_partner_seller_invitation(text, text, text, text, text) from public, anon;
revoke all on function public.revoke_sales_partner_seller_invitation(uuid, boolean) from public, anon;
revoke all on function public.accept_sales_partner_seller_invitation(text) from public, anon;
revoke all on function public.list_sales_partner_seller_invitations(text) from public, anon;

grant execute on function public.create_sales_partner_seller_invitation(text, text, text, text, text) to authenticated;
grant execute on function public.revoke_sales_partner_seller_invitation(uuid, boolean) to authenticated;
grant execute on function public.accept_sales_partner_seller_invitation(text) to authenticated;
grant execute on function public.list_sales_partner_seller_invitations(text) to authenticated;

commit;

select 'sales_partner_seller_invite_writer_v1_candidate_not_applied' as status;
