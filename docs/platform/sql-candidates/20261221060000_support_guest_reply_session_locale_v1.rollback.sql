-- Nondestructive rollback for guest reply locale candidate.
-- Restores the previously applied session/persist contract.
-- Does not delete ticket messages or existing tokens.

drop function if exists public.persist_platform_support_guest_reply_token(text, uuid, text, timestamptz, uuid, text);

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

alter table public.platform_support_guest_reply_tokens
  drop constraint if exists platform_support_guest_reply_tokens_locale_chk;

alter table public.platform_support_guest_reply_tokens
  drop column if exists locale;
