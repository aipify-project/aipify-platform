-- Nondestructive rollback for V7 durable runtime writers only.
-- Does NOT drop booking_v2_reservations (V6 overlap safety).

begin;

drop function if exists public.booking_v2_list_reservations(integer);
drop function if exists public.booking_v2_cancel_reservation(uuid, text);
drop function if exists public.booking_v2_confirm_reservation(uuid, text);
drop function if exists public.booking_v2_hold_reservation(
  text, text, text, text, timestamptz, timestamptz, integer, integer, text, timestamptz, text, text, boolean
);
drop function if exists public.booking_v2_resource_overlap_exists(uuid, text, timestamptz, timestamptz, integer, integer, uuid);

commit;
