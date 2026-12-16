-- VERIFY V7 durable writers — read-only.

select p.proname,
  has_function_privilege('anon', p.oid, 'execute') as anon_exec,
  has_function_privilege('authenticated', p.oid, 'execute') as auth_exec
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'booking_v2_resource_overlap_exists',
    'booking_v2_hold_reservation',
    'booking_v2_confirm_reservation',
    'booking_v2_cancel_reservation',
    'booking_v2_list_reservations'
  )
order by 1;

-- Table grants must remain empty for client roles (V6 invariant).
select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name = 'booking_v2_reservations'
  and grantee in ('PUBLIC', 'anon', 'authenticated')
order by 1, 2;

select to_regclass('public.booking_v2_reservations') as booking_v2_table;
