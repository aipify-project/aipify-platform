-- Staging TCM Seller Groups Core V1 — NON-DESTRUCTIVE ROLLBACK
-- Environment: Staging only (auedugihkduoaikfusqe)
-- Drops additive seller-group RPCs/tables only.
-- Does NOT touch sales_partner_program_memberships, TCM messages, VOC, or Presence.
-- Prefer revoke/drop RPCs first; DROP TABLE removes audit history — owner confirms.
-- NOT APPLIED — owner YES required.

begin;

revoke execute on function public.tcm_resolve_message_recipients(uuid, uuid[], uuid[]) from authenticated, anon, public;
revoke execute on function public.tcm_list_seller_group_members(uuid) from authenticated, anon, public;
revoke execute on function public.tcm_list_seller_groups(uuid, boolean, text) from authenticated, anon, public;
revoke execute on function public.tcm_remove_seller_group_members(uuid, uuid[]) from authenticated, anon, public;
revoke execute on function public.tcm_add_seller_group_members(uuid, uuid[]) from authenticated, anon, public;
revoke execute on function public.tcm_update_seller_group(uuid, text, text, text) from authenticated, anon, public;
revoke execute on function public.tcm_create_seller_group(uuid, text, text) from authenticated, anon, public;

drop function if exists public.tcm_resolve_message_recipients(uuid, uuid[], uuid[]);
drop function if exists public.tcm_list_seller_group_members(uuid);
drop function if exists public.tcm_list_seller_groups(uuid, boolean, text);
drop function if exists public.tcm_remove_seller_group_members(uuid, uuid[]);
drop function if exists public.tcm_add_seller_group_members(uuid, uuid[]);
drop function if exists public.tcm_update_seller_group(uuid, text, text, text);
drop function if exists public.tcm_create_seller_group(uuid, text, text);
drop function if exists public._tcm_seller_is_active_member(uuid, uuid);
drop function if exists public._tcm_seller_group_log(uuid, uuid, uuid, text, text, jsonb);

drop table if exists public.tcm_seller_group_audit_logs cascade;
drop table if exists public.tcm_seller_group_members cascade;
drop table if exists public.tcm_seller_groups cascade;

commit;
