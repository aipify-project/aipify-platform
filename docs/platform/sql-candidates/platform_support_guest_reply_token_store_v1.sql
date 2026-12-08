-- platform_support_guest_reply_token_store_v1
-- Secure web guest-reply association (hash-only token store + RPCs).
-- Distinct from inbound email association. Never auto-link accounts by email.
-- Apply only after owner YES. No Production without separate Production YES.
-- Nondestructive: create table / create or replace functions only.

create table if not exists public.platform_support_guest_reply_tokens (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null
    check (token_hash ~ '^[a-f0-9]{64}$'),
  ticket_id uuid not null,
  recipient_email_normalized text not null
    check (
      recipient_email_normalized ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
      and char_length(recipient_email_normalized) <= 254
    ),
  message_id uuid null,
  created_at timestamptz not null default timezone('utc', now()),
  expires_at timestamptz not null,
  revoked_at timestamptz null,
  consumed_at timestamptz null,
  last_submit_idempotency_key text null,
  last_submit_message_id uuid null,
  unique (token_hash)
);

create index if not exists platform_support_guest_reply_tokens_ticket_idx
  on public.platform_support_guest_reply_tokens (ticket_id, created_at desc);

create index if not exists platform_support_guest_reply_tokens_expires_idx
  on public.platform_support_guest_reply_tokens (expires_at)
  where revoked_at is null;

alter table public.platform_support_guest_reply_tokens enable row level security;
revoke all on table public.platform_support_guest_reply_tokens from public, anon, authenticated;

-- Persist hash after Platform public reply prepares a guest link (security definer).
create or replace function public.persist_platform_support_guest_reply_token(
  p_token_hash text,
  p_ticket_id uuid,
  p_recipient_email text,
  p_expires_at timestamptz,
  p_message_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(btrim(coalesce(p_recipient_email, '')));
  v_id uuid;
begin
  if p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_token_hash');
  end if;
  if p_ticket_id is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_ticket');
  end if;
  if v_email = '' or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_recipient');
  end if;
  if p_expires_at is null or p_expires_at <= timezone('utc', now()) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_expiry');
  end if;

  insert into public.platform_support_guest_reply_tokens (
    token_hash,
    ticket_id,
    recipient_email_normalized,
    message_id,
    expires_at
  )
  values (
    p_token_hash,
    p_ticket_id,
    v_email,
    p_message_id,
    p_expires_at
  )
  on conflict (token_hash) do update
    set expires_at = excluded.expires_at,
        message_id = coalesce(excluded.message_id, platform_support_guest_reply_tokens.message_id)
  returning id into v_id;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

revoke all on function public.persist_platform_support_guest_reply_token(text, uuid, text, timestamptz, uuid)
  from public, anon, authenticated;
grant execute on function public.persist_platform_support_guest_reply_token(text, uuid, text, timestamptz, uuid)
  to service_role;

-- Public guest session lookup — token presented by visitor; hash compared server-side.
create or replace function public.get_platform_support_guest_reply_session(
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text;
  v_row public.platform_support_guest_reply_tokens%rowtype;
  v_ticket_number text;
begin
  if p_token is null or char_length(p_token) < 40 or char_length(p_token) > 64 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_token');
  end if;

  v_hash := encode(extensions.digest(p_token, 'sha256'), 'hex');

  select * into v_row
  from public.platform_support_guest_reply_tokens
  where token_hash = v_hash
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if v_row.revoked_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'revoked');
  end if;
  if v_row.expires_at <= timezone('utc', now()) then
    return jsonb_build_object('ok', false, 'reason', 'expired');
  end if;

  begin
    v_ticket_number := public._pscwv1_ticket_number(v_row.ticket_id);
  exception when others then
    v_ticket_number := 'SUP-' || upper(substr(replace(v_row.ticket_id::text, '-', ''), 1, 8));
  end;

  return jsonb_build_object(
    'ok', true,
    'ticket_number', v_ticket_number,
    'expires_at', v_row.expires_at,
    'locale', null
  );
end;
$$;

revoke all on function public.get_platform_support_guest_reply_session(text)
  from public;
grant execute on function public.get_platform_support_guest_reply_session(text)
  to anon, authenticated, service_role;

-- Guest submits reply body → inbound ticket message (no account auto-link).
create or replace function public.submit_platform_support_guest_reply(
  p_token text,
  p_body text,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text;
  v_row public.platform_support_guest_reply_tokens%rowtype;
  v_body text := btrim(coalesce(p_body, ''));
  v_msg_id uuid;
  v_existing uuid;
begin
  if p_token is null or char_length(p_token) < 40 or char_length(p_token) > 64 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_token');
  end if;
  if char_length(v_body) < 10 or char_length(v_body) > 8000 then
    return jsonb_build_object('ok', false, 'reason', 'validation');
  end if;

  v_hash := encode(extensions.digest(p_token, 'sha256'), 'hex');

  select * into v_row
  from public.platform_support_guest_reply_tokens
  where token_hash = v_hash
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if v_row.revoked_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'revoked');
  end if;
  if v_row.expires_at <= timezone('utc', now()) then
    return jsonb_build_object('ok', false, 'reason', 'expired');
  end if;

  if p_idempotency_key is not null
     and btrim(p_idempotency_key) <> ''
     and v_row.last_submit_idempotency_key = btrim(p_idempotency_key)
     and v_row.last_submit_message_id is not null then
    return jsonb_build_object(
      'ok', true,
      'id', v_row.last_submit_message_id,
      'reason', 'duplicate'
    );
  end if;

  insert into public.platform_support_ticket_messages (
    ticket_id,
    direction,
    body_text,
    author_user_id,
    author_role,
    delivery_status
  )
  values (
    v_row.ticket_id,
    'inbound',
    left(v_body, 20000),
    null,
    'guest',
    'not_applicable'
  )
  returning id into v_msg_id;

  update public.platform_support_guest_reply_tokens
  set consumed_at = coalesce(consumed_at, timezone('utc', now())),
      last_submit_idempotency_key = nullif(btrim(coalesce(p_idempotency_key, '')), ''),
      last_submit_message_id = v_msg_id
  where id = v_row.id;

  return jsonb_build_object('ok', true, 'id', v_msg_id);
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'reason', 'duplicate');
  when undefined_table then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  when undefined_column then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
end;
$$;

revoke all on function public.submit_platform_support_guest_reply(text, text, text)
  from public;
grant execute on function public.submit_platform_support_guest_reply(text, text, text)
  to anon, authenticated, service_role;
