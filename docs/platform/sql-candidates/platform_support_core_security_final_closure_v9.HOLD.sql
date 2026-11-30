-- AIPIFY_AGENT_3_SUPPORT_V8_STAGING_INSTALL_AND_OPERATIONAL_E2E_V9 residual closure
-- PREPARED ONLY — DO NOT APPLY without exact owner YES naming this file + SHA256 + env.
-- HOLD V8 immutable: platform_support_core_security_final_closure_v8.sql
--   SHA256 31d047d2be25c66ca3b3b4916a96b8b0149684c59cde75b40e64e2e72f0fcb50
-- Staging auedugihkduoaikfusqe first. Production qbcqoixhrvhnuwphefvw forbidden until separate YES.
-- No email send. No Stripe. No auth/MFA. No C28E10B3 mutation.
--
-- Residuals found during V8 Staging E2E (not silently patched into V8):
-- 1) operator notification unique index omitted ticket_id → only one support_new_ticket per admin forever
-- 2) platform_support_public_reply_idempotency missing payload_hash + platform_message_id columns
-- 3) assigned_support_owner_id FK still references users(id) while assign RPC checks platform_admins.auth_user_id

begin;

-- ---------------------------------------------------------------------------
-- 1) New-ticket notify dedupe must be per ticket
-- ---------------------------------------------------------------------------
drop index if exists public.platform_support_operator_notifications_dedupe_uidx;

create unique index platform_support_operator_notifications_dedupe_uidx
  on public.platform_support_operator_notifications (
    recipient_auth_user_id,
    event_type,
    ticket_id,
    coalesce(source_app_message_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );

-- ---------------------------------------------------------------------------
-- 2) Public-reply idempotency columns required by V8 send_public_reply
-- ---------------------------------------------------------------------------
alter table public.platform_support_public_reply_idempotency
  add column if not exists platform_message_id uuid;

alter table public.platform_support_public_reply_idempotency
  add column if not exists payload_hash text;

-- Backfill empty hashes for any legacy rows so NOT NULL can be enforced safely later if desired.
update public.platform_support_public_reply_idempotency
set payload_hash = coalesce(nullif(payload_hash, ''), 'legacy_unhashed')
where payload_hash is null;

-- ---------------------------------------------------------------------------
-- 3) Assignment FK parity — auth.users (matches platform_admins.auth_user_id checks)
-- ---------------------------------------------------------------------------
do $$
declare
  v_orphans integer;
begin
  select count(*)::int into v_orphans
  from public.app_portal_support_requests r
  where r.assigned_support_owner_id is not null
    and not exists (select 1 from auth.users u where u.id = r.assigned_support_owner_id);

  if v_orphans > 0 then
    raise exception 'v9_preflight_assign_fk_orphans=% — refuse silent nulling', v_orphans;
  end if;

  if exists (
    select 1 from pg_constraint
    where conname = 'app_portal_support_requests_assigned_support_owner_id_fkey'
  ) then
    alter table public.app_portal_support_requests
      drop constraint app_portal_support_requests_assigned_support_owner_id_fkey;
  end if;

  alter table public.app_portal_support_requests
    add constraint app_portal_support_requests_assigned_support_owner_id_fkey
    foreign key (assigned_support_owner_id)
    references auth.users (id)
    on delete set null;
end $$;

select
  'PREPARED_ONLY_platform_support_core_security_final_closure_v9' as draft_marker,
  (select count(*) from public.app_portal_support_requests where assigned_support_owner_id is not null) as assigned_rows;

commit;
