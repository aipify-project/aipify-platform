-- Verify phone concat precedence fix in complete_growth_partner_public_signup
do $$
declare
  v_def text;
begin
  v_def := pg_get_functiondef('public.complete_growth_partner_public_signup(jsonb)'::regprocedure);
  if v_def ~ $$\|\| ' ' \|\| p_payload->>'phone_number'$$ then
    raise exception 'VERIFY_FAIL: unparenthesized phone concat still present';
  end if;
  if position($$(p_payload->>'phone_number')$$ in v_def) = 0 then
    raise exception 'VERIFY_FAIL: parenthesized phone_number extract missing';
  end if;
  raise notice 'VERIFY_PASS: public seller registration phone json-op hotfix';
end $$;

-- Expression-level proof
select coalesce(('{"phone_country_code":"+47","phone_number":"90000000"}'::jsonb)->>'phone_country_code', '+47')
  || ' '
  || (('{"phone_country_code":"+47","phone_number":"90000000"}'::jsonb)->>'phone_number') as phone_ok;
