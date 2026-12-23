-- CANDIDATE ONLY — DO NOT APPLY without exact owner YES.
-- Non-destructive rollback for rental_v1 durable runtime V7.
-- Drops rental_v1 RPCs and tables only. Does NOT touch booking_v2_* sealed writers.

begin;

drop function if exists public.rental_v1_list_calendar_blocks(timestamptz, timestamptz);
drop function if exists public.rental_v1_add_maintenance_block(uuid, timestamptz, timestamptz, text);
drop function if exists public.rental_v1_record_handover_event(uuid, text, text, integer);
drop function if exists public.rental_v1_transition_reservation(uuid, text, integer);
drop function if exists public.rental_v1_hold_reservation(
  uuid, text, timestamptz, timestamptz, text, timestamptz, text, text
);
drop function if exists public.rental_v1_upsert_asset(text, text, text, text, text, text);
drop function if exists public.rental_v1_asset_busy_exists(uuid, uuid, timestamptz, timestamptz, uuid);

drop table if exists public.rental_v1_handover_events;
drop table if exists public.rental_v1_maintenance_blocks;
drop table if exists public.rental_v1_reservations;
drop table if exists public.rental_v1_assets;

commit;
