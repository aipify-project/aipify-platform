-- Nondestructive rollback for invite capacity / waitlist V2.
-- Restores V1 invite create/accept capacity gates and prior decide function.
-- Fails closed if waitlist memberships exist.

begin;

do $guard$
begin
  if exists (
    select 1
    from public.sales_partner_program_memberships
    where status = 'waitlist'
  ) then
    raise exception 'rollback_blocked_waitlist_rows_exist' using errcode = 'P0001';
  end if;
end
$guard$;

-- Restore V1 create invitation (capacity gate on create).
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
    program_id, owner_tenant_id, invitee_email, invitee_full_name, personal_message,
    token_hash, status, delivery_status, invited_by, expires_at, idempotency_key
  ) values (
    v_program, v_org, v_email, v_name, v_message, v_hash, 'pending', 'not_sent',
    auth.uid(), v_expires, v_key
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
      'ok', true, 'persisted', true, 'duplicate', true,
      'invitation_id', v_row.id, 'status', 'accepted'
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
      'ok', false, 'persisted', false, 'reason', 'capacity_reached', 'capacity', v_capacity
    );
  end if;

  insert into public.sales_partner_program_memberships (
    program_id, seller_user_id, role, status
  ) values (
    v_row.program_id, v_user, 'seller', 'active'
  )
  on conflict (program_id, seller_user_id) do update set
    role = 'seller', status = 'active', updated_at = now()
  returning id into v_membership_id;

  update public.sales_partner_seller_invitations
  set status = 'accepted', accepted_at = now(), accepted_user_id = v_user, updated_at = now()
  where id = v_row.id;

  return jsonb_build_object(
    'ok', true, 'persisted', true, 'invitation_id', v_row.id,
    'membership_id', v_membership_id, 'program_id', v_row.program_id, 'status', 'accepted'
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
  v_seller_uid uuid;
  v_membership_id uuid;
  v_capacity jsonb;
  v_membership_status text := null;
  v_acceptances_bound integer := 0;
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
    return jsonb_build_object(
      'ok', true, 'persisted', false, 'reason', 'already_decided', 'status', v_row.status
    );
  end if;

  update public.sales_partner_seller_applications
  set status = v_decision, decided_at = now(), decided_by_auth_user_id = auth.uid(), updated_at = now()
  where id = v_row.id
  returning * into v_row;

  if v_decision = 'approved' then
    v_seller_uid := v_row.applicant_auth_user_id;
    if v_seller_uid is null then
      select u.id into v_seller_uid
      from auth.users u
      where lower(u.email) = lower(v_row.applicant_email)
      limit 1;
    end if;

    if v_seller_uid is not null then
      begin
        v_capacity := public.activate_sales_partner_seller_seat(v_program, v_seller_uid, 'seller');
      exception
        when others then
          v_capacity := jsonb_build_object('ok', false, 'error', 'membership_activation_failed');
      end;

      if coalesce((v_capacity->>'ok')::boolean, false) is not true
         and coalesce(v_capacity->>'error', '') is distinct from 'seller_already_active' then
        update public.sales_partner_seller_applications
        set status = 'pending', decided_at = null, decided_by_auth_user_id = null, updated_at = now()
        where id = v_row.id;
        return jsonb_build_object(
          'ok', false, 'persisted', false,
          'reason', coalesce(v_capacity->>'error', 'seller_capacity_blocked'),
          'capacity', v_capacity
        );
      end if;

      v_membership_id := coalesce(
        nullif(v_capacity->>'membership_id', '')::uuid,
        (
          select m.id from public.sales_partner_program_memberships m
          where m.program_id = v_program and m.seller_user_id = v_seller_uid
          limit 1
        )
      );
      v_membership_status := 'active';

      update public.sales_partner_seller_commission_terms_acceptances a
      set seller_user_id = v_seller_uid
      where a.application_id = v_row.id
        and a.organization_id = v_org
        and a.program_id = v_program
        and (a.seller_user_id is null or a.seller_user_id = v_seller_uid);

      get diagnostics v_acceptances_bound = row_count;
    else
      v_membership_status := 'pending_user';
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'application', jsonb_build_object(
      'id', v_row.id, 'status', v_row.status, 'decided_at', v_row.decided_at
    ),
    'membership', case
      when v_decision <> 'approved' then null
      else jsonb_build_object(
        'id', v_membership_id,
        'seller_user_id', v_seller_uid,
        'status', v_membership_status,
        'acceptances_bound', v_acceptances_bound
      )
    end
  );
end;
$function$;

alter table public.sales_partner_program_memberships
  drop constraint if exists sales_partner_program_memberships_status_check;

alter table public.sales_partner_program_memberships
  add constraint sales_partner_program_memberships_status_check
  check (status in ('active', 'inactive', 'invited', 'removed'));

commit;

select 'sales_partner_invite_capacity_waitlist_v2_rolled_back' as status;
