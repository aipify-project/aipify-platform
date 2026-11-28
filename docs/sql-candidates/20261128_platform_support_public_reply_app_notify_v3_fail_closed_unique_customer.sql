-- SQL CANDIDATE — NOT APPLIED — REQUIRES NEW OWNER YES (V5/V2 YES does NOT cover this file)
-- Task: AIPIFY_SUPPORT_GROWTH_INTEGRATION_ACTIVATION_MASTER_V6 (Agent 3)
-- Why v3: V2 selected oldest customers.id for company_id (ORDER BY created_at LIMIT 1).
--         That is arbitrary under multi-customer companies and can cross-notify the wrong
--         presence tenant. V6 contract: notify only when mapping is unambiguous.
-- Contract:
--   presence_notifications.tenant_id = customers.id (not companies.id)
--   Notify iff exactly ONE customers row for ticket.company_id AND company is not platform
--   Skip (soft, reply still succeeds) when: platform company, 0 customers, >1 customers
--   Return notify_skip_reason for observability; never body/PII in notification
-- Target: Staging auedugihkduoaikfusqe AFTER foundation candidate applied + verified,
--         then Production qbcqoixhrvhnuwphefvw (separate YES).
-- Preserves: V1 (b599dab2…) and V2 (37b5963b…) files unchanged under their SHAs.
-- Depends on: platform_support_send_public_reply LIVE, record_presence_notification,
--             customers.company_id, companies.is_platform

create unique index if not exists presence_notifications_support_reply_msg_uidx
  on public.presence_notifications (
    tenant_id,
    ((metadata ->> 'app_message_id'))
  )
  where event_type = 'support_public_reply'
    and metadata ? 'app_message_id';

create or replace function public.platform_support_send_public_reply(
  p_ticket_id uuid,
  p_body text,
  p_idempotency_key text default null,
  p_template_id text default null,
  p_template_version integer default null,
  p_include_signature boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_body text := left(btrim(coalesce(p_body, '')), 5000);
  v_ticket public.app_portal_support_requests%rowtype;
  v_app_msg_id uuid;
  v_plat_msg_id uuid;
  v_key text := nullif(btrim(coalesce(p_idempotency_key, '')), '');
  v_existing uuid;
  v_is_platform boolean := false;
  v_customer_id uuid := null;
  v_customer_count integer := 0;
  v_notification_id uuid := null;
  v_notify_skip_reason text := null;
begin
  perform public._ppsf258_require_platform_access();

  if p_ticket_id is null or char_length(v_body) < 1 then
    raise exception 'invalid argument';
  end if;

  select * into v_ticket
  from public.app_portal_support_requests
  where id = p_ticket_id
  for update;

  if v_ticket.id is null then
    raise exception 'not found';
  end if;

  if v_key is not null then
    select message_id into v_existing
    from public.platform_support_public_reply_idempotency
    where actor_user_id = v_uid
      and ticket_id = p_ticket_id
      and idempotency_key = v_key;
    if v_existing is not null then
      return jsonb_build_object(
        'ok', true,
        'idempotent', true,
        'id', v_existing,
        'app_message_id', v_existing,
        'direction', 'outbound',
        'delivery_status', 'inbox_persisted',
        'email_status', 'not_sent'
      );
    end if;
  end if;

  insert into public.app_portal_support_request_messages (
    request_id, company_id, author_user_id, author_role, visibility, body, email_status
  ) values (
    v_ticket.id, v_ticket.company_id, v_uid, 'support', 'customer_visible', v_body, 'not_sent'
  ) returning id into v_app_msg_id;

  insert into public.platform_support_ticket_messages (
    ticket_id, direction, body_text, author_user_id, author_role, delivery_status,
    template_id, template_version, signature_version
  ) values (
    v_ticket.id, 'outbound', left(v_body, 20000), v_uid, 'platform_agent', 'inbox_persisted',
    nullif(btrim(coalesce(p_template_id, '')), ''), p_template_version, null
  ) returning id into v_plat_msg_id;

  update public.app_portal_support_requests
  set status = case
        when status in ('new', 'open', 'in_progress', 'waiting_for_aipify', 'reopened')
          then 'waiting_for_customer'
        else status
      end,
      updated_at = timezone('utc', now())
  where id = v_ticket.id;

  insert into public.platform_support_ticket_admin_audit (
    ticket_id, event_type, description, performed_by, metadata
  ) values (
    v_ticket.id,
    'public_reply_sent',
    'Public reply persisted to customer inbox (email not sent)',
    v_uid,
    jsonb_build_object(
      'app_message_id', v_app_msg_id,
      'platform_message_id', v_plat_msg_id,
      'delivery_status', 'inbox_persisted',
      'email_status', 'not_sent',
      'include_signature', coalesce(p_include_signature, false)
    )
  );

  if v_key is not null then
    insert into public.platform_support_public_reply_idempotency (
      actor_user_id, ticket_id, idempotency_key, message_id
    ) values (v_uid, v_ticket.id, v_key, v_app_msg_id)
    on conflict do nothing;
  end if;

  -- Resolve unique customers.id for ticket company (presence tenant_id = customer id).
  -- Fail closed on 0 or >1 customers — never pick arbitrary oldest.
  begin
    select coalesce(c.is_platform, false) into v_is_platform
    from public.companies c
    where c.id = v_ticket.company_id;

    if coalesce(v_is_platform, false) = true then
      v_notify_skip_reason := 'platform_company';
    else
      select count(*)::int into v_customer_count
      from public.customers cu
      where cu.company_id = v_ticket.company_id;

      if v_customer_count = 1 then
        select cu.id into v_customer_id
        from public.customers cu
        where cu.company_id = v_ticket.company_id;

        v_notification_id := public.record_presence_notification(
          v_customer_id,
          'support_public_reply',
          'important',
          'New reply from Aipify Support',
          'Open Kundeservice to read the latest reply.',
          '["in_app"]'::jsonb,
          '[]'::jsonb,
          '/app/support/requests/' || v_ticket.id::text,
          jsonb_build_object(
            'ticket_id', v_ticket.id,
            'company_id', v_ticket.company_id,
            'app_message_id', v_app_msg_id,
            'platform_message_id', v_plat_msg_id,
            'source', 'platform_support_send_public_reply'
          )
        );
      elsif v_customer_count = 0 then
        v_notify_skip_reason := 'no_customer_for_company';
      else
        v_notify_skip_reason := 'ambiguous_multi_customer';
      end if;
    end if;
  exception when others then
    v_notification_id := null;
    v_customer_id := null;
    v_notify_skip_reason := 'notify_soft_fail';
  end;

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'id', v_app_msg_id,
    'app_message_id', v_app_msg_id,
    'platform_message_id', v_plat_msg_id,
    'direction', 'outbound',
    'delivery_status', 'inbox_persisted',
    'email_status', 'not_sent',
    'notification_id', v_notification_id,
    'presence_tenant_id', v_customer_id,
    'notify_skip_reason', v_notify_skip_reason
  );
end;
$$;

revoke all on function public.platform_support_send_public_reply(
  uuid, text, text, text, integer, boolean
) from public, anon;

grant execute on function public.platform_support_send_public_reply(
  uuid, text, text, text, integer, boolean
) to authenticated, service_role;

-- ROLLBACK: restore prior send function body from
--   docs/sql-candidates/20261127_platform_support_send_public_reply_v1.sql
--   drop index if exists public.presence_notifications_support_reply_msg_uidx;
