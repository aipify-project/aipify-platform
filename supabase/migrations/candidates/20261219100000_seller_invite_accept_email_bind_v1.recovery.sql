-- Recovery restores the previous waitlist-capable accept function without email bind.
-- Apply only with exact owner YES. Does not delete invitation or membership rows.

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

  perform 1
  from public.sales_partner_program_memberships
  where program_id = v_row.program_id
  for update;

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
    returning id, status into v_membership_id, v_membership_status;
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
