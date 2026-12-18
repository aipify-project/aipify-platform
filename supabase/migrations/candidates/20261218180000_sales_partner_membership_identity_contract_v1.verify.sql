-- Read-only postcheck for membership identity contract. Counts only.
select
  to_regprocedure('public._sp_canonical_auth_user_id(uuid)') is not null as helper_present,
  to_regprocedure('public.activate_sales_partner_seller_seat(uuid,uuid,text)') is not null as seat_present,
  to_regprocedure('public.list_seller_authorized_companies()') is not null as authz_present,
  position(
    '_sp_canonical_auth_user_id' in
    pg_get_functiondef('public.activate_sales_partner_seller_seat(uuid,uuid,text)'::regprocedure)
  ) > 0 as seat_canonical,
  position(
    '_sp_canonical_auth_user_id' in
    pg_get_functiondef('public.list_seller_authorized_companies()'::regprocedure)
  ) > 0 as authz_canonical,
  position(
    '_sp_canonical_auth_user_id' in
    pg_get_functiondef('public.decide_sales_partner_seller_application(uuid,text,boolean,text)'::regprocedure)
  ) > 0 as decide_canonical,
  position(
    '_sp_canonical_auth_user_id' in
    pg_get_functiondef('public.activate_sales_partner_commercial_license_from_payment(uuid,text,text,text,uuid)'::regprocedure)
  ) > 0 as license_canonical,
  exists (
    select 1
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    where c.relname = 'sales_partner_program_memberships'
      and t.tgname = 'sales_partner_program_memberships_identity_guard'
      and not t.tgisinternal
  ) as identity_trigger_present,
  (
    select count(*)
    from public.sales_partner_program_memberships m
    where exists (select 1 from public.organizations o where o.id = m.seller_user_id)
       or exists (select 1 from public.customers c where c.id = m.seller_user_id)
  ) as remaining_org_or_customer_membership_ids,
  (
    select count(*)
    from public.sales_partner_program_memberships m
    join public.sales_partner_programs p on p.id = m.program_id
    where m.role = 'seller'
      and m.status = 'active'
      and p.kind = 'tenant_commercial'
      and public._sp_canonical_auth_user_id(m.seller_user_id) is not null
  ) as active_tenant_sellers_with_canonical_auth;
