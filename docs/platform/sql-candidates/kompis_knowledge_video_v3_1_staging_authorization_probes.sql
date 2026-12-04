-- Kompis Knowledge Video V3.1 — EXECUTABLE Staging authorization probes
-- STATUS: Not a migration. Run AFTER Staging YES apply of
--   20261204224500_kompis_knowledge_video_admin_v3_1_final.sql
-- Environment: Staging only (auedugihkduoaikfusqe). No Production. No storage create.
--
-- These probes are executable (not comment-only). Grant/privilege assertions run as
-- the applying role. Session-bound deny probes document SET ROLE / JWT steps.

begin;

-- ---------------------------------------------------------------------------
-- Probe 1 — Consumer list/get RPCs must NOT be executable by authenticated
-- ---------------------------------------------------------------------------
do $$
declare
  v_bad int := 0;
  r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'list_kompis_knowledge_videos_authorized',
        'get_kompis_knowledge_video'
      )
  loop
    if has_function_privilege('authenticated', r.sig, 'execute') then
      raise exception 'PROBE1_FAIL: authenticated still has EXECUTE on %', r.sig;
    end if;
    v_bad := v_bad + 1;
  end loop;
  -- Prefer functions absent; if remnants exist they must deny authenticated.
  raise notice 'PROBE1_PASS: client consumer RPCs absent or non-executable for authenticated (checked % remnant(s))', v_bad;
end;
$$;

-- ---------------------------------------------------------------------------
-- Probe 2 — Internal filter: authenticated DENIED, service_role GRANTED (FAQ V3)
-- ---------------------------------------------------------------------------
do $$
declare
  v_oid regprocedure :=
    'public._kompis_knowledge_video_filter_internal(text[], text, text, text[], text[], text, uuid)'::regprocedure;
begin
  if has_function_privilege('authenticated', v_oid, 'execute') then
    raise exception 'PROBE2_FAIL: authenticated has EXECUTE on internal filter';
  end if;
  if has_function_privilege('anon', v_oid, 'execute') then
    raise exception 'PROBE2_FAIL: anon has EXECUTE on internal filter';
  end if;
  if not has_function_privilege('service_role', v_oid, 'execute') then
    raise exception 'PROBE2_FAIL: service_role missing EXECUTE on internal filter';
  end if;
  raise notice 'PROBE2_PASS: internal filter service_role-only';
end;
$$;

-- ---------------------------------------------------------------------------
-- Probe 3 — Helpers revoke authenticated EXECUTE
-- ---------------------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        '_kompis_knowledge_video_row',
        '_kompis_knowledge_video_row_consumer',
        '_kompis_knowledge_video_require_platform_admin',
        '_kompis_knowledge_video_resolve_caller',
        '_kompis_knowledge_video_row_eligible',
        '_kompis_knowledge_video_locale_format_ok',
        '_kompis_knowledge_video_assert_publishable',
        '_kompis_knowledge_video_filter_internal'
      )
  loop
    if has_function_privilege('authenticated', r.sig, 'execute') then
      raise exception 'PROBE3_FAIL: authenticated EXECUTE on %', r.sig;
    end if;
  end loop;
  raise notice 'PROBE3_PASS: internal helpers deny authenticated EXECUTE';
end;
$$;

-- ---------------------------------------------------------------------------
-- Probe 4 — Admin mutation RPCs remain authenticated + RLS on tables
-- ---------------------------------------------------------------------------
do $$
begin
  if not has_function_privilege(
    'authenticated',
    'public.list_kompis_knowledge_videos_admin()'::regprocedure,
    'execute'
  ) then
    raise exception 'PROBE4_FAIL: admin list missing authenticated EXECUTE';
  end if;
  if not has_function_privilege(
    'authenticated',
    'public.record_kompis_knowledge_video_action(jsonb)'::regprocedure,
    'execute'
  ) then
    raise exception 'PROBE4_FAIL: record action missing authenticated EXECUTE';
  end if;
  if not exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'kompis_knowledge_videos'
      and c.relrowsecurity
  ) then
    raise exception 'PROBE4_FAIL: RLS not enabled on kompis_knowledge_videos';
  end if;
  if has_table_privilege('authenticated', 'public.kompis_knowledge_videos', 'select') then
    raise exception 'PROBE4_FAIL: authenticated can SELECT kompis_knowledge_videos';
  end if;
  raise notice 'PROBE4_PASS: admin RPC grants + RLS deny table select';
end;
$$;

-- ---------------------------------------------------------------------------
-- Probe 5 — Public approval bypass / targeting invalidation (service_role seed)
-- Requires platform admin JWT session for record_kompis_knowledge_video_action.
-- Operator steps (run outside this DO when JWT available):
--   A) create_draft with audiences+locales
--   B) approve_public
--   C) update_targeting change audiences → expect public_publish_approved=false
--   D) publish_public without re-approve → expect public_approval_required
--   E) forged product_refs via authenticated list RPC → function missing / no execute
-- ---------------------------------------------------------------------------
do $$
begin
  raise notice 'PROBE5_OPERATOR: run JWT-bound publish/targeting steps documented above after admin login';
end;
$$;

-- ---------------------------------------------------------------------------
-- Probe 6 — Suspended platform_admins cannot mutate (operator JWT)
-- Create/verify suspended platform_admins row cannot call record_* / list_admin.
-- Expect: forbidden / Not authorized.
-- ---------------------------------------------------------------------------
do $$
begin
  raise notice 'PROBE6_OPERATOR: suspended platform_admins JWT must fail admin RPCs';
end;
$$;

commit;

-- Expected notice stream: PROBE1_PASS … PROBE4_PASS; PROBE5/6 operator follow-ups.
