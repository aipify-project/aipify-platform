-- PREPARED ONLY. Not authorized by V14.
-- Token placeholder: YES_APPLY_SUPPORT_MERCHANT_INTAKE_RPC_STAGING then separate activation.
-- env: staging auedugihkduoaikfusqe first. Production forbidden until a separate YES.
-- RPC: public.platform_support_intake_merchant_create
-- Program: tenant_commercial only (sales_partner_programs.kind).
-- Distinct from Growth Partners platform_support_intake_partner_create and from
-- merchant seller↔company tenant-seller-messages.
-- Tickets land on the platform company with channel=merchant for Aipify Support.
-- Active membership required. Suspended/terminated/anonymous denied.
-- No email send. No Academy/exam. No client-supplied tenant IDs.

begin;

-- Extend channel check only if the constraint exists.
do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'app_portal_support_requests_channel_check'
  ) then
    alter table public.app_portal_support_requests
      drop constraint app_portal_support_requests_channel_check;
    alter table public.app_portal_support_requests
      add constraint app_portal_support_requests_channel_check
      check (
        channel is null
        or channel in (
          'app_portal'::text,
          'web'::text,
          'partner'::text,
          'merchant'::text,
          'kompis'::text,
          'manual'::text
        )
      );
  end if;
end $$;

-- Idempotency scope extension when the table exists.
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'platform_support_intake_idempotency'
  ) then
    begin
      alter table public.platform_support_intake_idempotency
        drop constraint if exists platform_support_intake_idempotency_scope_check;
    exception when undefined_object then
      null;
    end;
    alter table public.platform_support_intake_idempotency
      add constraint platform_support_intake_idempotency_scope_check
      check (scope in ('web', 'partner', 'merchant'));
  end if;
end $$;

create or replace function public._psmiv1_require_merchant_membership(p_program_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_membership_id uuid;
  v_status text;
  v_role text;
  v_kind text;
begin
  if v_uid is null then
    raise exception 'forbidden';
  end if;
  if p_program_id is null then
    raise exception 'forbidden';
  end if;

  select p.kind into v_kind
  from public.sales_partner_programs p
  where p.id = p_program_id;
  if v_kind is distinct from 'tenant_commercial' then
    raise exception 'forbidden';
  end if;

  select m.id, m.status, m.role
    into v_membership_id, v_status, v_role
  from public.sales_partner_program_memberships m
  where m.program_id = p_program_id
    and m.auth_user_id = v_uid
  order by case when m.status = 'active' then 0 else 1 end
  limit 1;

  if v_membership_id is null then
    raise exception 'forbidden';
  end if;
  if v_status is distinct from 'active' then
    raise exception 'forbidden';
  end if;
  if v_role not in ('seller', 'program_owner', 'program_admin') then
    raise exception 'forbidden';
  end if;
  return v_membership_id;
end;
$$;

revoke all on function public._psmiv1_require_merchant_membership(uuid)
  from public, anon, authenticated;

create or replace function public.platform_support_intake_merchant_create(
  p_title text,
  p_body text,
  p_category text default 'general',
  p_priority text default 'normal',
  p_program_id uuid default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_membership_id uuid;
  v_title text := btrim(coalesce(p_title, ''));
  v_body text := btrim(coalesce(p_body, ''));
  v_idem text := nullif(btrim(coalesce(p_idempotency_key, '')), '');
  v_company_id uuid;
  v_ticket_id uuid;
  v_msg_id uuid;
  v_existing uuid;
begin
  v_membership_id := public._psmiv1_require_merchant_membership(p_program_id);

  if char_length(v_title) < 3 or char_length(v_title) > 200 then
    raise exception 'invalid title';
  end if;
  if char_length(v_body) < 10 or char_length(v_body) > 8000 then
    raise exception 'invalid body';
  end if;

  if v_idem is not null then
    if char_length(v_idem) < 8 or char_length(v_idem) > 120 then
      raise exception 'invalid idempotency key';
    end if;
    if exists (
      select 1 from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = '_psacv3_lock_intake_idempotency'
    ) then
      perform public._psacv3_lock_intake_idempotency('merchant', v_membership_id::text, v_idem);
    end if;

    select i.ticket_id into v_existing
    from public.platform_support_intake_idempotency i
    where i.scope = 'merchant'
      and i.actor_key = v_membership_id::text
      and i.idempotency_key = v_idem
    limit 1;
    if v_existing is not null then
      return jsonb_build_object(
        'ok', true,
        'idempotent', true,
        'ticket_id', v_existing,
        'ticket_number', public._psacv3_ticket_number(v_existing),
        'channel', 'merchant',
        'program_kind', 'tenant_commercial',
        'status', 'open'
      );
    end if;
  end if;

  v_company_id := public._psacv3_platform_company_id();

  insert into public.app_portal_support_requests (
    company_id,
    title,
    description,
    category,
    priority,
    status,
    created_by,
    related_module,
    channel,
    invoice_reference,
    attachments,
    internal_notes
  ) values (
    v_company_id,
    left(v_title, 200),
    left(v_body, 8000),
    public._psacv3_map_category(p_category),
    public._psacv3_map_priority(p_priority),
    'open',
    v_uid,
    'sales_partner_merchant',
    'merchant',
    null,
    '[]'::jsonb,
    ''
  ) returning id into v_ticket_id;

  insert into public.platform_support_ticket_messages (
    ticket_id, direction, body_text, author_user_id, author_role, delivery_status
  ) values (
    v_ticket_id, 'inbound', left(v_body, 20000), v_uid, 'merchant_seller', 'not_applicable'
  ) returning id into v_msg_id;

  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'platform_support_ticket_admin_audit'
  ) then
    insert into public.platform_support_ticket_admin_audit (
      ticket_id, event_type, description, performed_by, metadata
    ) values (
      v_ticket_id,
      'intake_created',
      'Merchant Sales Partner support intake created',
      v_uid,
      jsonb_build_object(
        'channel', 'merchant',
        'program_kind', 'tenant_commercial',
        'program_id', p_program_id,
        'membership_id', v_membership_id,
        'message_id', v_msg_id
      )
    );
  end if;

  if v_idem is not null then
    insert into public.platform_support_intake_idempotency (
      scope, actor_key, idempotency_key, ticket_id
    ) values ('merchant', v_membership_id::text, v_idem, v_ticket_id)
    on conflict (scope, actor_key, idempotency_key) do nothing;
  end if;

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'ticket_id', v_ticket_id,
    'ticket_number', public._psacv3_ticket_number(v_ticket_id),
    'channel', 'merchant',
    'program_kind', 'tenant_commercial',
    'status', 'open'
  );
end;
$$;

revoke all on function public.platform_support_intake_merchant_create(
  text, text, text, text, uuid, text
) from public, anon;
grant execute on function public.platform_support_intake_merchant_create(
  text, text, text, text, uuid, text
) to authenticated;

select 'PREPARED_ONLY_platform_support_intake_merchant_create_v1' as draft_marker;

commit;
