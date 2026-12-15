-- VERIFY CANDIDATE — read-only. Run after forward apply on the authorized target only.
-- AIPIFY Booking/Rental overlap safety V2 (shared Booking + Rental durable boundary).
-- Expect: table present; RLS on; no grants to public/anon/authenticated; function present; revoke EXECUTE.
-- Does not insert, update, delete, or mutate customer/reservation rows.

-- 1) Table exists
select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'booking_v2_reservations'
  and c.relkind = 'r';

-- 2) Unique idempotency + range check present
select conname, contype
from pg_constraint
where conrelid = 'public.booking_v2_reservations'::regclass
  and conname in (
    'booking_v2_reservations_idempotency_uq',
    'booking_v2_reservations_range_chk'
  )
order by 1;

-- 3) Partial time indexes present
select indexname
from pg_indexes
where schemaname = 'public'
  and tablename = 'booking_v2_reservations'
  and indexname in (
    'booking_v2_reservations_tenant_staff_time_idx',
    'booking_v2_reservations_tenant_resource_time_idx'
  )
order by 1;

-- 4) Table privileges — expect no grants to public/anon/authenticated
select
  grantee,
  privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name = 'booking_v2_reservations'
  and grantee in ('PUBLIC', 'anon', 'authenticated')
order by 1, 2;

-- 5) Overlap helper exists; EXECUTE revoked from public/anon/authenticated
select
  p.proname,
  pg_get_function_identity_arguments(p.oid) as args,
  has_function_privilege('anon', p.oid, 'execute') as anon_exec,
  has_function_privilege('authenticated', p.oid, 'execute') as auth_exec,
  has_function_privilege('public', p.oid, 'execute') as public_exec
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'booking_v2_staff_overlap_exists';

-- 6) Preservation check — apt610 phase booking tables untouched (presence probe only)
select c.relname
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
  and c.relname like 'apt610%'
order by 1
limit 20;
