-- Seller invitation accept binds to confirmed invitee email. V2.
-- PREPARED ONLY — do not apply without a new exact owner YES.
-- Corrects V1 Staging finding: an inactive or removed membership must not be reactivated.
-- Staging first, then Production. No invitation rows are created by this file.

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
  v_membership_status text;
  v_email text;
  v_confirmed timestamptz;
  v_existing_status text;
begin
  v_user := auth.uid();
  if v_user is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select lower(trim(u.email)), u.email_confirmed_at
    into v_email, v_confirmed
  from auth.users u
  where u.id = v_user;

  if v_email is null or v_email = '' or v_confirmed is null then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'email_mismatch');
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

  if lower(trim(v_row.invitee_email)) is distinct from v_email then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'email_mismatch');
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

  perform 1
  from public.sales_partner_program_memberships
  where program_id = v_row.program_id
  for update;

  select status into v_existing_status
  from public.sales_partner_program_memberships
  where program_id = v_row.program_id
    and seller_user_id = v_user;

  if v_existing_status in ('inactive', 'removed') then
    return jsonb_build_object(
      'ok', false,
      'persisted', false,
      'reason', 'membership_inactive',
      'membership_status', v_existing_status
    );
  end if;

  v_capacity := public.assert_sales_partner_seller_capacity(v_row.program_id);
  if coalesce((v_capacity ->> 'ok')::boolean, false) is true then
    insert into public.sales_partner_program_memberships (
      program_id, seller_user_id, role, status
    ) values (
      v_row.program_id, v_user, 'seller', 'active'
    )
    on conflict (program_id, seller_user_id) do update set
      role = 'seller',
      status = 'active',
      updated_at = now()
    where public.sales_partner_program_memberships.status in ('active', 'waitlist', 'invited')
    returning id into v_membership_id;
    v_membership_status := 'active';
  else
    insert into public.sales_partner_program_memberships (
      program_id, seller_user_id, role, status
    ) values (
      v_row.program_id, v_user, 'seller', 'waitlist'
    )
    on conflict (program_id, seller_user_id) do update set
      role = 'seller',
      status = case
        when public.sales_partner_program_memberships.status = 'active' then 'active'
        else 'waitlist'
      end,
      updated_at = now()
    where public.sales_partner_program_memberships.status in ('active', 'waitlist', 'invited')
    returning id, status into v_membership_id, v_membership_status;
  end if;

  if v_membership_id is null then
    return jsonb_build_object(
      'ok', false,
      'persisted', false,
      'reason', 'membership_inactive'
    );
  end if;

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
    'status', 'accepted',
    'membership_status', v_membership_status,
    'waitlisted', v_membership_status = 'waitlist'
  );
end;
$function$;

revoke all on function public.accept_sales_partner_seller_invitation(text) from public, anon;
grant execute on function public.accept_sales_partner_seller_invitation(text) to authenticated;
