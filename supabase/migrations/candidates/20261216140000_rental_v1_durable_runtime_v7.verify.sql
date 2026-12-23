-- Read-only verification for rental_v1 durable runtime V7 (post-apply).
-- Expect: four tables + busy/upsert/hold/transition/handover/maintenance/calendar RPCs.

select
  to_regclass('public.rental_v1_assets') is not null as assets_ok,
  to_regclass('public.rental_v1_reservations') is not null as reservations_ok,
  to_regclass('public.rental_v1_maintenance_blocks') is not null as maintenance_ok,
  to_regclass('public.rental_v1_handover_events') is not null as handover_ok,
  to_regprocedure('public.rental_v1_asset_busy_exists(uuid,uuid,timestamptz,timestamptz,uuid)') is not null as busy_fn_ok,
  to_regprocedure('public.rental_v1_upsert_asset(text,text,text,text,text,text)') is not null as upsert_fn_ok,
  to_regprocedure(
    'public.rental_v1_hold_reservation(uuid,text,timestamptz,timestamptz,text,timestamptz,text,text)'
  ) is not null as hold_fn_ok,
  to_regprocedure('public.rental_v1_transition_reservation(uuid,text,integer)') is not null as transition_fn_ok,
  to_regprocedure('public.rental_v1_record_handover_event(uuid,text,text,integer)') is not null as handover_fn_ok,
  to_regprocedure('public.rental_v1_add_maintenance_block(uuid,timestamptz,timestamptz,text)') is not null as maintenance_fn_ok,
  to_regprocedure('public.rental_v1_list_calendar_blocks(timestamptz,timestamptz)') is not null as calendar_fn_ok;
