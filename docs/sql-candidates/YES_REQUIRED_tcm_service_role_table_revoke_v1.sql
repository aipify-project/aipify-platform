-- YES REQUIRED — TCM least-privilege revoke (Production qbcqoixhrvhnuwphefvw / Staging auedugihkduoaikfusqe)
-- Observed: service_role has full table DML on tcm_program_messages and tcm_program_message_user_state.
-- authenticated already has EXECUTE on tcm_* RPCs. Tables should be RPC-only.
-- Do NOT apply without exact owner YES naming this file SHA.

BEGIN;

REVOKE ALL ON TABLE public.tcm_program_messages FROM service_role;
REVOKE ALL ON TABLE public.tcm_program_message_user_state FROM service_role;

-- Keep service_role EXECUTE only if a documented server path requires it.
-- Prefer authenticated actor-bound RPCs. Optional further harden:
-- REVOKE EXECUTE ON FUNCTION public.tcm_send_program_message FROM service_role;
-- REVOKE EXECUTE ON FUNCTION public.tcm_list_program_messages FROM service_role;
-- REVOKE EXECUTE ON FUNCTION public.tcm_mark_program_message_read FROM service_role;
-- REVOKE EXECUTE ON FUNCTION public.tcm_set_program_message_folder FROM service_role;
-- REVOKE EXECUTE ON FUNCTION public.tcm_restore_program_message_folder FROM service_role;
-- REVOKE EXECUTE ON FUNCTION public.tcm_program_message_unread_count FROM service_role;

COMMIT;
