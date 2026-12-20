-- Production cleanup V4: drop temporary state tables after unused parents are gone.
-- Not applied. Requires owner YES.

do $drop_state$
begin
  if exists (
    select 1 from public.customers
    where customer_number in (
      'AIP-000043','AIP-000044','AIP-000045','AIP-000046','AIP-000047','AIP-000048',
      'AIP-E2E-ACADEMY-ISSUER','AIP-E2E-ACADEMY-SELLER'
    )
  ) then
    raise exception 'GUARD FAIL: unused customer targets still present';
  end if;

  if exists (select 1 from auth.users where id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') then
    raise exception 'GUARD FAIL: leftover auth identity still present';
  end if;

  drop table if exists public.aipify_unused_cleanup_v4_jobs;
  drop table if exists public.aipify_unused_cleanup_v4_companies;
  drop table if exists public.aipify_unused_cleanup_v4_targets;
end;
$drop_state$;
