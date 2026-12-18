-- ROLLBACK — YES_STAGING_FIXTURE_COMMERCIAL_SUBSCRIPTION_V1
-- Environment: Staging Core ONLY — auedugihkduoaikfusqe
-- Removes only the fixture customer subscription created by this pack.
-- Does not touch the unrelated Staging subscription.
-- Does not mutate owner, products, commission rates, or published terms.
-- Does not hardcode APP access. After removal, license status returns to
-- the pre-apply paused posture because no fixture subscription remains.

do $$
declare
  v_customer uuid := '063c4962-5c3e-4137-88c4-cc304004a436';
  v_unrelated_before integer;
begin
  select count(*) into v_unrelated_before
    from public.subscriptions
   where customer_id <> v_customer;

  delete from public.subscriptions
   where customer_id = v_customer;

  if exists (select 1 from public.subscriptions where customer_id = v_customer) then
    raise exception 'STAGING_FIXTURE_SUBSCRIPTION_ROLLBACK_FAILED' using errcode = 'P0001';
  end if;

  if (
    select count(*) from public.subscriptions
     where customer_id <> v_customer
  ) <> v_unrelated_before then
    raise exception 'STAGING_UNRELATED_SUBSCRIPTION_MUTATED' using errcode = 'P0001';
  end if;
end;
$$;
