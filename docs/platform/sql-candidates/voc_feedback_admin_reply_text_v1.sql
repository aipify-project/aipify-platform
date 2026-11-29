-- Voice of the Customer — admin reply text (coordination with Agent 3)
-- Status: NOT APPLIED · requires separate exact owner YES
-- Target: Production qbcqoixhrvhnuwphefvw (Aipify Core)
--
-- Gap: voc_feedback_submissions has wants_response but no reply_text / replied_at.
-- Platform record_voc_feedback_action supports notify_customer (audit only) —
-- no customer-visible reply body for APP history.
--
-- Ownership: Agent 3 Core communication; Agent 2 consumes via history row DTO.
-- Do not create a parallel feedback inbox. Extend existing VOC table only.
-- Email transport remains OFF until separate YES.
--
-- This candidate is schema + RPC surface only — no seed, no Production testwrites.

alter table public.voc_feedback_submissions
  add column if not exists admin_reply_text text not null default '',
  add column if not exists admin_replied_at timestamptz,
  add column if not exists admin_replied_by uuid;

comment on column public.voc_feedback_submissions.admin_reply_text is
  'Optional Platform Admin reply visible to the submitting customer when set.';

-- REPLACE helpers/actions in a follow-up Agent 3 migration after this column lands:
--   _voc273_build_feedback_row includes admin_reply_text / admin_replied_at for customer history
--   record_voc_feedback_action action 'reply_customer' sets text + status + audit
--   Presence/notification hook is separate YES (no email without transport YES)
