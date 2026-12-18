-- Nondestructive recovery note for test-org cleanup V2.
-- Deleted organization / customer / company / GP profile rows are not reconstructed here.
-- Customer numbers AIP-000043..048 remain permanently consumed (never recycled).
-- auth.users for svein@bedriftsystem.no is intentionally preserved by the forward script.
-- Disposable @example.com auth rows removed by forward may be re-created only via new registration.
-- UnoNight AIP-000001 is never touched.
select
  'cleanup_v2_recovery_nondestructive'::text as recovery_mode,
  (select count(*) from public.customers where customer_number = 'AIP-000001')::int as unonight_present,
  (select count(*) from auth.users where lower(email) = 'svein@bedriftsystem.no')::int as svein_auth_present;
