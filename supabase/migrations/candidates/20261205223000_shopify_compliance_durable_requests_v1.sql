-- CANDIDATE ONLY — do not apply without owner YES.
-- AIPIFY Shopify compliance durable requests (Aipify Sales Partner).
-- Staging-first: auedugihkduoaikfusqe. Production requires separate YES.
-- Never stores email/phone/raw Shopify payloads.
-- Unonight PlatformV3: untouched.

begin;

create table if not exists public.shopify_compliance_requests (
  id uuid primary key default gen_random_uuid(),
  topic text not null
    check (topic in ('customers/data_request', 'customers/redact', 'shop/redact')),
  shop_domain text,
  shop_id text,
  customer_external_id text,
  order_ids jsonb not null default '[]'::jsonb,
  webhook_idempotency_key text not null,
  payload_fingerprint text,
  status text not null default 'received'
    check (status in (
      'received',
      'queued',
      'processing',
      'completed',
      'completed_no_data',
      'failed',
      'awaiting_vault_delete_yes'
    )),
  due_at timestamptz not null,
  result_summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint shopify_compliance_requests_idempotency_uidx unique (webhook_idempotency_key)
);

create index if not exists shopify_compliance_requests_status_due_idx
  on public.shopify_compliance_requests (status, due_at);

create index if not exists shopify_compliance_requests_shop_domain_idx
  on public.shopify_compliance_requests (shop_domain);

alter table public.shopify_compliance_requests enable row level security;
revoke all on table public.shopify_compliance_requests from public, anon, authenticated;

-- Enqueue (idempotent). service_role only.
create or replace function public.enqueue_shopify_compliance_request(
  p_topic text,
  p_shop_domain text,
  p_shop_id text,
  p_customer_external_id text,
  p_order_ids jsonb,
  p_webhook_idempotency_key text,
  p_payload_fingerprint text,
  p_due_within_days integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.shopify_compliance_requests;
  v_due timestamptz;
begin
  if p_topic not in ('customers/data_request', 'customers/redact', 'shop/redact') then
    raise exception 'invalid_compliance_topic';
  end if;
  if p_webhook_idempotency_key is null or length(trim(p_webhook_idempotency_key)) < 8 then
    raise exception 'idempotency_key_required';
  end if;

  v_due := now() + make_interval(days => greatest(coalesce(p_due_within_days, 30), 1));

  insert into public.shopify_compliance_requests as r (
    topic, shop_domain, shop_id, customer_external_id, order_ids,
    webhook_idempotency_key, payload_fingerprint, status, due_at
  ) values (
    p_topic,
    nullif(trim(coalesce(p_shop_domain, '')), ''),
    nullif(trim(coalesce(p_shop_id, '')), ''),
    nullif(trim(coalesce(p_customer_external_id, '')), ''),
    coalesce(p_order_ids, '[]'::jsonb),
    trim(p_webhook_idempotency_key),
    nullif(trim(coalesce(p_payload_fingerprint, '')), ''),
    'queued',
    v_due
  )
  on conflict (webhook_idempotency_key) do update
    set updated_at = now()
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'id', v_row.id,
    'topic', v_row.topic,
    'status', v_row.status,
    'due_at', v_row.due_at,
    'replay', (v_row.created_at < v_row.updated_at)
  );
end;
$$;

revoke all on function public.enqueue_shopify_compliance_request(
  text, text, text, text, jsonb, text, text, integer
) from public, anon, authenticated;
grant execute on function public.enqueue_shopify_compliance_request(
  text, text, text, text, jsonb, text, text, integer
) to service_role;

-- Process one request. Vault/connection revoke only when p_allow_vault_delete = true.
create or replace function public.process_shopify_compliance_request(
  p_request_id uuid,
  p_allow_vault_delete boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.shopify_compliance_requests;
  v_summary jsonb := '{}'::jsonb;
  v_connections int := 0;
  v_status text;
begin
  select * into v_row
  from public.shopify_compliance_requests
  where id = p_request_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if v_row.status in ('completed', 'completed_no_data') then
    return jsonb_build_object(
      'ok', true,
      'id', v_row.id,
      'status', v_row.status,
      'result_summary', v_row.result_summary,
      'idempotent', true
    );
  end if;

  update public.shopify_compliance_requests
  set status = 'processing', updated_at = now()
  where id = v_row.id;

  if v_row.topic = 'customers/data_request' then
    -- Aipify stores attribution IDs only — prepare ID-only export package metadata.
    v_summary := jsonb_build_object(
      'action', 'export_ids_only',
      'shop_domain', v_row.shop_domain,
      'customer_external_id', v_row.customer_external_id,
      'order_ids', coalesce(v_row.order_ids, '[]'::jsonb),
      'note', 'No customer email/phone/name stored by design; merchant receives ID inventory only.'
    );
    v_status := 'completed';

  elsif v_row.topic = 'customers/redact' then
    -- No customer contact PII rows by design. Mark complete with empty deletion set.
    v_summary := jsonb_build_object(
      'action', 'redact_customer_ids',
      'customer_external_id', v_row.customer_external_id,
      'order_ids', coalesce(v_row.order_ids, '[]'::jsonb),
      'rows_deleted', 0,
      'note', 'No customer contact PII persisted; attribution IDs retained only if lawful program accounting requires (owner policy).'
    );
    v_status := 'completed_no_data';

  elsif v_row.topic = 'shop/redact' then
    if not coalesce(p_allow_vault_delete, false) then
      v_summary := jsonb_build_object(
        'action', 'shop_redact_pending_vault_yes',
        'shop_domain', v_row.shop_domain,
        'note', 'Connection/vault revoke blocked until owner YES production_vault_delete_on_shop_redact=YES'
      );
      update public.shopify_compliance_requests
      set status = 'awaiting_vault_delete_yes',
          result_summary = v_summary,
          updated_at = now()
      where id = v_row.id;
      return jsonb_build_object(
        'ok', true,
        'id', v_row.id,
        'status', 'awaiting_vault_delete_yes',
        'result_summary', v_summary
      );
    end if;

    -- Revoke Shopify CIC connections matching access_summary.shop (never Unonight / other providers).
    update public.app_portal_integration_connections c
    set status = 'revoked',
        removed_at = coalesce(c.removed_at, now()),
        updated_at = now()
    where c.provider_key = 'shopify'
      and c.removed_at is null
      and v_row.shop_domain is not null
      and (
        lower(coalesce(c.access_summary->>'shop', '')) = lower(v_row.shop_domain)
        or lower(coalesce(c.access_summary->>'shop_domain', '')) = lower(v_row.shop_domain)
      );
    get diagnostics v_connections = row_count;

    -- Soft-revoke vault credentials (retain rows for audit; never hard-delete history).
    update public.app_portal_integration_credential_vault v
    set revoked_at = coalesce(v.revoked_at, now())
    where v.revoked_at is null
      and v.connection_id in (
        select c.id
        from public.app_portal_integration_connections c
        where c.provider_key = 'shopify'
          and v_row.shop_domain is not null
          and (
            lower(coalesce(c.access_summary->>'shop', '')) = lower(v_row.shop_domain)
            or lower(coalesce(c.access_summary->>'shop_domain', '')) = lower(v_row.shop_domain)
          )
      );

    v_summary := jsonb_build_object(
      'action', 'shop_redact_revoke',
      'shop_domain', v_row.shop_domain,
      'connections_updated', v_connections,
      'provider_key', 'shopify'
    );
    v_status := 'completed';
  else
    raise exception 'invalid_compliance_topic';
  end if;

  update public.shopify_compliance_requests
  set status = v_status,
      result_summary = v_summary,
      updated_at = now(),
      completed_at = now()
  where id = v_row.id;

  return jsonb_build_object(
    'ok', true,
    'id', v_row.id,
    'status', v_status,
    'result_summary', v_summary
  );
end;
$$;

revoke all on function public.process_shopify_compliance_request(uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.process_shopify_compliance_request(uuid, boolean)
  to service_role;

commit;
