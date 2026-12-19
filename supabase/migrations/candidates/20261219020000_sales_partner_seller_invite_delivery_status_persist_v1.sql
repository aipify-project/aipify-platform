-- CANDIDATE ONLY — do not apply without exact owner YES naming this file + SHA256.
-- Persist invitation delivery_status after dedicated invite transport accept or fail.
-- Does not send email. Does not create memberships. Writer default remains not_sent.
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw

begin;

do $preflight$
begin
  if to_regclass('public.sales_partner_seller_invitations') is null then
    raise exception 'dependency_missing_sales_partner_seller_invitations' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_branding_resolve_organization()') is null then
    raise exception 'dependency_missing__sp_branding_resolve_organization' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_branding_assert_write_actor(uuid)') is null then
    raise exception 'dependency_missing__sp_branding_assert_write_actor' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_merchant_resolve_tenant_commercial_program(uuid)') is null then
    raise exception 'dependency_missing__sp_merchant_resolve_tenant_commercial_program' using errcode = 'P0001';
  end if;
end
$preflight$;

create or replace function public.record_sales_partner_seller_invitation_delivery(
  p_invitation_id uuid,
  p_delivery_status text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_program uuid;
  v_status text;
  v_row public.sales_partner_seller_invitations%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  v_status := lower(trim(coalesce(p_delivery_status, '')));
  if v_status not in ('queued', 'sent', 'failed') then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'invalid_delivery_status');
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
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'invitation_not_found');
  end if;

  if v_row.status is distinct from 'pending' then
    return jsonb_build_object(
      'ok', false,
      'persisted', false,
      'reason', 'invitation_not_pending',
      'status', v_row.status,
      'delivery_status', v_row.delivery_status
    );
  end if;

  if v_row.delivery_status = v_status then
    return jsonb_build_object(
      'ok', true,
      'persisted', true,
      'duplicate', true,
      'invitation_id', v_row.id,
      'delivery_status', v_row.delivery_status
    );
  end if;

  if v_row.delivery_status = 'sent' and v_status is distinct from 'sent' then
    return jsonb_build_object(
      'ok', false,
      'persisted', false,
      'reason', 'delivery_already_sent',
      'delivery_status', v_row.delivery_status
    );
  end if;

  update public.sales_partner_seller_invitations
  set delivery_status = v_status,
      updated_at = now()
  where id = v_row.id;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'invitation_id', v_row.id,
    'delivery_status', v_status
  );
end;
$function$;

revoke all on function public.record_sales_partner_seller_invitation_delivery(uuid, text) from public, anon;
grant execute on function public.record_sales_partner_seller_invitation_delivery(uuid, text) to authenticated;

commit;

select 'sales_partner_seller_invite_delivery_status_persist_v1_candidate_not_applied' as status;
