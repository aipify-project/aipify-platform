-- Production pre-apply capture for YES_APPLY_PRODUCTION_SUPPORT_CUSTOMER_REPLY_AUTHOR_AUTH_UID_V1
-- Captured at 2026-12-04T21:18:09.662Z
-- project=qbcqoixhrvhnuwphefvw
-- NOT EXECUTED · rollback only under separate YES
--
-- Preflight markers: {"fk_auth_users":"auth.users","create_seeds_opening":false,"reply_has_v_auth_uid":false,"reply_plat_uses_auth":false}
-- reply ACL: [{"grantee":"authenticated","privilege":"EXECUTE"},{"grantee":"postgres","privilege":"EXECUTE"},{"grantee":"service_role","privilege":"EXECUTE"}]
-- create ACL: [{"grantee":"authenticated","privilege":"EXECUTE"},{"grantee":"postgres","privilege":"EXECUTE"},{"grantee":"service_role","privilege":"EXECUTE"}]

-- ========== reply_app_portal_support_request (pre-apply) ==========
CREATE OR REPLACE FUNCTION public.reply_app_portal_support_request(p_id uuid, p_body text, p_idempotency_key text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_ctx jsonb;
  v_r public.app_portal_support_requests;
  v_user_id uuid;
  v_body text := left(trim(coalesce(p_body, '')), 5000);
  v_msg_id uuid;
  v_plat_msg_id uuid;
  v_key text := nullif(btrim(coalesce(p_idempotency_key, '')), '');
  v_existing public.app_portal_support_reply_idempotency%rowtype;
  v_payload_hash text;
  v_next_status text;
  v_notify_count integer := 0;
begin
  if char_length(v_body) < 1 then
    raise exception 'empty_body';
  end if;

  if v_key is not null and (char_length(v_key) < 8 or char_length(v_key) > 128) then
    raise exception 'invalid_idempotency_key';
  end if;

  v_ctx := public._apsr271_access_context();
  v_user_id := (v_ctx->>'user_id')::uuid;
  if v_user_id is null then
    raise exception 'Support request access denied';
  end if;

  select * into v_r from public.app_portal_support_requests where id = p_id for update;
  if v_r.id is null then raise exception 'Support request not found'; end if;

  if not public._apsr271_can_reply_request(v_r.company_id, v_r.created_by, v_ctx) then
    raise exception 'Support request access denied';
  end if;

  if v_r.status in ('closed', 'archived') then
    raise exception 'case_closed';
  end if;

  v_payload_hash := encode(extensions.digest(convert_to(v_body, 'UTF8'), 'sha256'), 'hex');

  if v_key is not null then
    select * into v_existing
    from public.app_portal_support_reply_idempotency i
    where i.actor_user_id = v_user_id
      and i.request_id = p_id
      and i.idempotency_key = v_key;

    if found then
      if v_existing.payload_hash <> v_payload_hash then
        raise exception 'idempotency_payload_conflict';
      end if;
      return jsonb_build_object(
        'ok', true,
        'idempotent', true,
        'message_id', v_existing.message_id,
        'platform_message_id', v_existing.platform_message_id,
        'email_status', 'not_sent'
      );
    end if;
  end if;

  insert into public.app_portal_support_request_messages (
    request_id, company_id, author_user_id, author_role, visibility, body, email_status
  ) values (
    p_id, v_r.company_id, v_user_id, 'customer', 'customer_visible', v_body, 'not_sent'
  ) returning id into v_msg_id;

  insert into public.platform_support_ticket_messages (
    ticket_id, direction, body_text, author_user_id, author_role, delivery_status, source_app_message_id
  ) values (
    p_id, 'inbound', left(v_body, 20000), v_user_id, 'customer', 'inbox_persisted', v_msg_id
  ) returning id into v_plat_msg_id;

  v_next_status := public._psv5_apply_status_transition(v_r.status, 'customer_reply');
  update public.app_portal_support_requests
  set status = v_next_status,
      updated_at = now()
  where id = p_id;

  if v_key is not null then
    insert into public.app_portal_support_reply_idempotency (
      company_id, actor_user_id, request_id, idempotency_key, message_id, platform_message_id, payload_hash
    ) values (
      v_r.company_id, v_user_id, p_id, v_key, v_msg_id, v_plat_msg_id, v_payload_hash
    );
  end if;

  perform public._apsr271_log_event(
    p_id,
    v_r.company_id,
    'customer_portal_reply',
    'Customer posted a portal message',
    v_user_id,
    jsonb_build_object(
      'message_id', v_msg_id,
      'platform_message_id', v_plat_msg_id,
      'email_status', 'not_sent'
    )
  );

  begin
    v_notify_count := public._psv5_notify_platform_operators_customer_reply(p_id, v_msg_id);
  exception when others then
    v_notify_count := 0;
    insert into public.platform_support_notify_delivery_diagnostics (
      ticket_id, source_app_message_id, channel, diagnostic_code, diagnostic_detail
    ) values (
      p_id, v_msg_id, 'operator_inbox', sqlstate, left(sqlerrm, 300)
    );
  end;

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'message_id', v_msg_id,
    'platform_message_id', v_plat_msg_id,
    'email_status', 'not_sent',
    'operator_notify_count', v_notify_count,
    'status', v_next_status
  );
end;
$function$
;

-- ========== create_app_portal_support_request (pre-apply) ==========
CREATE OR REPLACE FUNCTION public.create_app_portal_support_request(p_title text, p_description text DEFAULT ''::text, p_category text DEFAULT 'general'::text, p_priority text DEFAULT 'medium'::text, p_related_module text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_ctx jsonb;
  v_company_id uuid;
  v_user_id uuid;
  v_id uuid;
  v_r public.app_portal_support_requests;
begin
  v_ctx := public._apsr271_access_context();
  v_company_id := (v_ctx->>'company_id')::uuid;
  v_user_id := (v_ctx->>'user_id')::uuid;
  if v_company_id is null or v_user_id is null then
    raise exception 'Support request access denied';
  end if;

  insert into public.app_portal_support_requests (
    company_id, title, description, category, priority, status, created_by, related_module
  ) values (
    v_company_id,
    left(trim(p_title), 200),
    left(coalesce(p_description, ''), 5000),
    coalesce(nullif(trim(p_category), ''), 'general'),
    coalesce(nullif(trim(p_priority), ''), 'medium'),
    'open',
    v_user_id,
    nullif(trim(p_related_module), '')
  ) returning id into v_id;

  perform public._apsr271_log_event(v_id, v_company_id, 'created', 'Support request created', v_user_id, jsonb_build_object('status', 'open'));

  -- Operator notify: AFTER INSERT trigger _psv8_trg_notify_new_support_ticket (all intake paths).
  select * into v_r from public.app_portal_support_requests where id = v_id;
  return jsonb_build_object(
    'created', true,
    'request', public._apsr271_request_row(v_r),
    'operator_notify_deferred_to_trigger', true,
    'email_status', 'not_sent'
  );
end;
$function$
;
