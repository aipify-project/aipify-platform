-- SQL CANDIDATE — NOT APPLIED — REQUIRES SEPARATE OWNER YES
-- Token suggestion: YES_TENANT_COMMERCIAL_DIRECT_MESSAGES_V9_LICENSE_ACTOR
-- Apply AFTER V8 SHA 875e35a41a9cf85d98e5ba804beb6d3135a6fa9685d7c7c599c1b29290c83dd3
-- Does NOT replace the V8 file (old YES bytes stay frozen).
-- ENV: prefer Staging auedugihkduoaikfusqe first; Production qbcqoixhrvhnuwphefvw needs its own YES.
--
-- Delta:
-- 1) _tcm_require_program: tenant_commercial + active + active license when license_id set;
--    fail closed if license missing/inactive/expired.
-- 2) tcm_send_program_message: seller_to_admin binds seller_user_id to _mta_app_user_id()
--    (ignore client-supplied seller id).
--
-- Rollback: restore V8 function bodies from the V8 candidate file.

create or replace function public._tcm_require_program(p_program_id uuid)
returns public.sales_partner_programs
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_p public.sales_partner_programs%rowtype;
  v_lic public.sales_partner_program_licenses%rowtype;
begin
  select * into v_p from public.sales_partner_programs where id = p_program_id;
  if v_p.id is null then
    raise exception 'program_not_found';
  end if;
  if v_p.kind is distinct from 'tenant_commercial' or coalesce(v_p.active, false) is not true then
    raise exception 'csp_plane_forbidden';
  end if;
  if v_p.license_id is null then
    raise exception 'license_inactive';
  end if;
  select * into v_lic from public.sales_partner_program_licenses where id = v_p.license_id;
  if v_lic.id is null or v_lic.status is distinct from 'active' then
    raise exception 'license_inactive';
  end if;
  if v_lic.expires_at is not null and v_lic.expires_at < now() then
    raise exception 'license_inactive';
  end if;
  if v_lic.owner_tenant_id is distinct from v_p.owner_tenant_id then
    raise exception 'csp_plane_forbidden';
  end if;
  return v_p;
end;
$$;

revoke all on function public._tcm_require_program(uuid) from public, anon, authenticated;

create or replace function public.tcm_send_program_message(
  p_program_id uuid,
  p_seller_user_id uuid,
  p_direction text,
  p_body text,
  p_subject text default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_auth uuid := auth.uid();
  v_actor uuid := public._mta_app_user_id();
  v_p public.sales_partner_programs%rowtype;
  v_body text := left(trim(coalesce(p_body, '')), 5000);
  v_dir text := nullif(trim(coalesce(p_direction, '')), '');
  v_key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
  v_seller uuid := p_seller_user_id;
  v_existing uuid;
  v_msg_id uuid;
  v_member_ok boolean := false;
begin
  if v_auth is null or v_actor is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized');
  end if;
  if char_length(v_body) < 1 then
    return jsonb_build_object('found', false, 'error', 'empty_body');
  end if;
  if v_dir is null or v_dir not in ('admin_to_seller', 'seller_to_admin') then
    return jsonb_build_object('found', false, 'error', 'invalid_direction');
  end if;
  if p_program_id is null then
    return jsonb_build_object('found', false, 'error', 'invalid_argument');
  end if;

  begin
    v_p := public._tcm_require_program(p_program_id);
  exception
    when others then
      return jsonb_build_object('found', false, 'error', sqlerrm);
  end;

  if v_dir = 'seller_to_admin' then
    v_seller := v_actor;
  elsif v_seller is null then
    return jsonb_build_object('found', false, 'error', 'invalid_argument');
  end if;

  select exists (
    select 1 from public.sales_partner_program_memberships m
    where m.program_id = v_p.id
      and m.seller_user_id = v_seller
      and m.status = 'active'
  ) into v_member_ok;
  if not v_member_ok then
    return jsonb_build_object('found', false, 'error', 'unauthorized_seller');
  end if;

  if v_dir = 'admin_to_seller' then
    if not public._tcm_is_tenant_admin(v_p.owner_tenant_id, v_actor) then
      return jsonb_build_object('found', false, 'error', 'unauthorized_admin');
    end if;
  end if;

  if v_key is not null then
    select id into v_existing
    from public.tcm_program_messages
    where program_id = v_p.id
      and created_by_user_id = v_actor
      and idempotency_key = v_key
    limit 1;
    if v_existing is not null then
      return jsonb_build_object(
        'found', true,
        'idempotent', true,
        'id', v_existing,
        'delivery_status', 'recorded',
        'email', false,
        'mass_send', false
      );
    end if;
  end if;

  insert into public.tcm_program_messages (
    program_id, owner_tenant_id, seller_user_id, direction, subject, body,
    delivery_status, created_by_auth_user_id, created_by_user_id, idempotency_key
  ) values (
    v_p.id, v_p.owner_tenant_id, v_seller, v_dir,
    nullif(trim(coalesce(p_subject, '')), ''),
    v_body, 'recorded', v_auth, v_actor, v_key
  ) returning id into v_msg_id;

  insert into public.tcm_program_message_user_state (message_id, user_id, folder)
  values (v_msg_id, v_actor, 'sent')
  on conflict do nothing;

  if v_dir = 'admin_to_seller' then
    insert into public.tcm_program_message_user_state (message_id, user_id, folder)
    values (v_msg_id, v_seller, 'inbox')
    on conflict do nothing;
  else
    insert into public.tcm_program_message_user_state (message_id, user_id, folder)
    select v_msg_id, ou.user_id, 'inbox'
    from public.organization_users ou
    where ou.organization_id = v_p.owner_tenant_id
      and ou.status = 'active'
      and ou.role in ('owner', 'administrator')
      and ou.user_id is distinct from v_actor
    on conflict do nothing;
  end if;

  return jsonb_build_object(
    'found', true,
    'id', v_msg_id,
    'delivery_status', 'recorded',
    'email', false,
    'mass_send', false
  );
end;
$$;

revoke all on function public.tcm_send_program_message(uuid, uuid, text, text, text, text) from public, anon;
grant execute on function public.tcm_send_program_message(uuid, uuid, text, text, text, text) to authenticated, service_role;
