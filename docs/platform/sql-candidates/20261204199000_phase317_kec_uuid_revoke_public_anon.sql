-- Phase 317 security correction — revoke PUBLIC/anon EXECUTE on APP KEC overload
-- STATUS: candidate only. NOT APPLIED. Separate owner YES required.
-- Target: Production qbcqoixhrvhnuwphefvw (and Staging auedugihkduoaikfusqe if still open).
-- Does NOT change function body. Does NOT touch jsonb Platform KEC overload.
-- Does NOT start Knowledge Evolution & Video.
--
-- Audit (2026-12-04):
--   public.get_knowledge_evolution_center(uuid) from Phase 317 still grants
--   EXECUTE to PUBLIC/anon in Production after A→C V3 apply (jsonb overload correctly revoked).
--   Function body remains security definer with:
--     v_tenant := coalesce(p_org_id, public._kec_require_tenant());
--     perform public._irp_require_permission('knowledge_evolution.view', v_tenant);
--   So unauthorized callers fail inside the body, but EXECUTE surface is unnecessarily open.
--   APP route: app/api/knowledge-evolution/center/route.ts → rpc without args (uuid default null).
--
-- Safe correction: REVOKE PUBLIC + anon; keep authenticated (existing grant).

revoke all on function public.get_knowledge_evolution_center(uuid) from public;
revoke all on function public.get_knowledge_evolution_center(uuid) from anon;
grant execute on function public.get_knowledge_evolution_center(uuid) to authenticated;

-- Optional defense-in-depth for sibling action RPC (same Phase 317 surface).
revoke all on function public.process_knowledge_evolution_action(jsonb) from public;
revoke all on function public.process_knowledge_evolution_action(jsonb) from anon;
grant execute on function public.process_knowledge_evolution_action(jsonb) to authenticated;
