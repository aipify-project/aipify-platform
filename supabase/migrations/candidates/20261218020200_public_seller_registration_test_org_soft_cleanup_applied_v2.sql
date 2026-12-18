do $cleanup$
declare
  r record;
  v_auth uuid;
  v_n int := 0;
begin
  if not exists (select 1 from public.customers where customer_number = 'AIP-000001') then
    raise exception 'GUARD FAIL: UnoNight missing';
  end if;

  select count(*) into v_n from public.customers
  where customer_number in ('AIP-000043','AIP-000044','AIP-000046','AIP-000047','AIP-000048');
  if v_n <> 5 then raise exception 'GUARD FAIL: expected 5 targets, found %', v_n; end if;

  for r in
    select c.id as customer_id, c.company_id, c.customer_number, lower(coalesce(c.email,'')) as email
    from public.customers c
    where c.customer_number in ('AIP-000043','AIP-000044','AIP-000046','AIP-000047','AIP-000048')
  loop
    if exists (select 1 from public.companies co where co.id = r.company_id and coalesce(co.is_platform,false)) then
      raise exception 'GUARD FAIL: platform company %', r.customer_number;
    end if;

    delete from public.growth_partner_training_progress tp
    using public.growth_partner_app_profiles g
    where tp.profile_id = g.id and g.organization_id = r.customer_id;

    delete from public.growth_partner_tracking_link_aliases a
    using public.growth_partner_app_profiles g
    where a.profile_id = g.id and g.organization_id = r.customer_id;

    delete from public.growth_partner_tracking_links l
    using public.growth_partner_app_profiles g
    where l.profile_id = g.id and g.organization_id = r.customer_id;

    delete from public.growth_partner_app_audit a
    using public.growth_partner_app_profiles g
    where a.profile_id = g.id and g.organization_id = r.customer_id;

    delete from public.growth_partner_app_profiles where organization_id = r.customer_id;
    delete from public.organization_users where organization_id = r.customer_id;

    update public.customers
    set status = 'cancelled',
        company_name = left('[removed] ' || coalesce(company_name, customer_number), 200),
        updated_at = now()
    where id = r.customer_id;

    update public.companies
    set name = left('[removed] ' || coalesce(name, 'org'), 200)
    where id = r.company_id and coalesce(is_platform,false) = false;

    for v_auth in
      select u.auth_user_id from public.users u
      where u.company_id = r.company_id and u.auth_user_id is not null
    loop
      delete from public.users where company_id = r.company_id and auth_user_id = v_auth;
      if r.email like '%@example.com' then
        delete from auth.users au
        where au.id = v_auth
          and lower(au.email) like '%@example.com'
          and lower(au.email) not like '%@bedriftsystem.%'
          and lower(au.email) not like '%@aipify.ai'
          and lower(au.email) not like '%@unonight.%';
      end if;
    end loop;
  end loop;
end;
$cleanup$;
