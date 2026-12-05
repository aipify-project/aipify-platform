-- Rollback / recovery for public_checkout activation store V1
-- Nondestructive preference: drop RPCs first; drop tables only if empty.
-- Do not apply without owner YES. Staging first.

begin;

drop function if exists public.consume_public_checkout_activation_token(text);
drop function if exists public.issue_public_checkout_activation_token(text, text, integer);
drop function if exists public.record_public_checkout_payment_verified(
  text, text, text, text, text, text, text, text, text, jsonb, text, text, text, text, text, text, numeric, text, text
);

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'public_checkout_activation_tokens'
  ) and not exists (select 1 from public.public_checkout_activation_tokens limit 1) then
    drop table public.public_checkout_activation_tokens;
  end if;

  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'public_checkout_purchases'
  ) and not exists (select 1 from public.public_checkout_purchases limit 1) then
    drop table public.public_checkout_purchases;
  end if;
end $$;

commit;
