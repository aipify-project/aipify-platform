-- READ-ONLY preflight capture for Announcement Center V3 apply
-- Status: CAPTURE ONLY — do not treat as apply candidate
-- Run against target env BEFORE YES_APPLY … V3
-- Capture BOTH function definitions, ownership, and ACLs.

-- 1) Function definitions
select 'get_global_announcement_center' as fn,
       pg_get_functiondef('public.get_global_announcement_center(jsonb)'::regprocedure) as def;

select '_gacc272_build_row' as fn,
       pg_get_functiondef('public._gacc272_build_row(uuid)'::regprocedure) as def;

-- 2) Ownership
select p.proname,
       pg_get_userbyid(p.proowner) as owner,
       p.prosecdef as security_definer,
       p.provolatile as volatility
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('get_global_announcement_center', '_gacc272_build_row');

-- 3) ACLs
select p.proname,
       coalesce(p.proacl::text, '<default/null ACL>') as acl
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('get_global_announcement_center', '_gacc272_build_row');

-- 4) Row counts (no content)
select 'global_announcements' as tbl, count(*)::bigint as n from public.global_announcements
union all
select 'global_announcement_analytics', count(*)::bigint from public.global_announcement_analytics
union all
select 'global_announcement_audit_logs', count(*)::bigint from public.global_announcement_audit_logs;
