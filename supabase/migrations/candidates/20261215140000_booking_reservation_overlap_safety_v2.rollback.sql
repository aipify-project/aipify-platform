-- Nondestructive rollback candidate for booking_v2 overlap safety (PREPARED_ONLY).
-- Drops V2 objects only — does not touch apt610 phase tables.

begin;

drop function if exists public.booking_v2_staff_overlap_exists(uuid, text, timestamptz, timestamptz, integer, integer, uuid);
drop table if exists public.booking_v2_reservations;

commit;
