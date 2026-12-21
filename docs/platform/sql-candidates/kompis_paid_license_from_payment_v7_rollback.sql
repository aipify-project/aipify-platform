-- PREPARED_ONLY
-- APPLY_BLOCKED until the owner replies YES to this exact rollback file.
-- Drops the payment fulfillment writers only. Existing tenant_modules rows
-- created by a verified payment are retained.

do $$
begin
  raise exception 'APPLY_BLOCKED kompis_paid_license_from_payment_v7_rollback';
end $$;

drop function if exists public.activate_kompis_web_license_from_payment(uuid, text, text, text, text, timestamptz);
drop function if exists public.activate_kompis_bedrift_license_from_payment(uuid, text, text, text, text, timestamptz);
drop table if exists public.kompis_paid_license_activations;
