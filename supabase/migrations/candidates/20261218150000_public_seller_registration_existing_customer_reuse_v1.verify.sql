-- Verify existing-customer reuse in complete_growth_partner_public_signup
-- Hard-fail on function body contract. Soft-report customers_email_lower_uidx:
-- this change never drops the index; Staging may never have received the
-- identity-domain migration that created it.

do $$
declare
  v_def text;
begin
  v_def := pg_get_functiondef('public.complete_growth_partner_public_signup(jsonb)'::regprocedure);

  if v_def is null then
    raise exception 'verify_failed: function missing';
  end if;

  if position('lower(c.email) = lower(v_auth_email)' in v_def) = 0 then
    raise exception 'verify_failed: missing email customer reuse lookup';
  end if;

  if position('existing_customer_identity' in v_def) = 0 then
    raise exception 'verify_failed: missing existing_customer_identity flag';
  end if;

  if position('seller_application_already_exists' in v_def) = 0 then
    raise exception 'verify_failed: missing duplicate application guard';
  end if;

  if position('existing_account_application_conflict' in v_def) = 0 then
    raise exception 'verify_failed: missing unique_violation safety message';
  end if;

  -- Phone concat must remain parenthesized (prior P0 hotfix).
  if position($bad$|| ' ' || p_payload->>'phone_number'$bad$ in v_def) > 0 then
    raise exception 'verify_failed: unparenthesized phone concat present';
  end if;

  if position($ok$(p_payload->>'phone_number')$ok$ in v_def) = 0 then
    raise exception 'verify_failed: parenthesized phone extract missing';
  end if;

  raise notice 'verify_ok: existing_customer_reuse_v1';
end;
$$;

select
  true as reuse_lookup_present,
  true as duplicate_guard_present,
  exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and indexname = 'customers_email_lower_uidx'
  ) as unique_index_present,
  to_regprocedure('public.complete_growth_partner_public_signup(jsonb)') is not null as function_present;
