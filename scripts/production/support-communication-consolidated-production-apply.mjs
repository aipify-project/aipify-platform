#!/usr/bin/env node
/**
 * Exact owner YES (2026-12-05):
 *   YES_APPLY_PRODUCTION_GLOBAL_ANNOUNCEMENT_CENTER_READ_ONLY_STABLE_V3
 *   YES_APPLY_PRODUCTION_SUPPORT_MINE_SCOPED_COUNTS_V2_1
 *   YES_APPLY_PRODUCTION_TCM_SELLER_GROUPS_CORE_V1 (skip if installed)
 * Production ONLY: qbcqoixhrvhnuwphefvw
 * Approved pack commit: c2cb6448fe34b9f57c52157f67ee8277e51f2be3
 * No VOC replay · Email/Push/Public publication forbidden · No fixtures
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "../..");
const PRODUCTION = "qbcqoixhrvhnuwphefvw";
const STAGING = "auedugihkduoaikfusqe";
const OUT = path.join(
  ROOT,
  "docs/platform/sql-candidates/captures/production_consolidated_apply_20261205",
);

const OPS = [
  {
    id: "ANNOUNCEMENT_V3",
    token: "YES_APPLY_PRODUCTION_GLOBAL_ANNOUNCEMENT_CENTER_READ_ONLY_STABLE_V3",
    forward: "docs/platform/sql-candidates/get_global_announcement_center_read_only_stable_v3.sql",
    expect: "b223f97b33aad3f91d67ffcde7ae9b494c3d243fb470afce296fc594474cabbd",
    rollback: "docs/platform/sql-candidates/get_global_announcement_center_read_only_stable_v3_rollback.sql",
    rollbackExpect: "657056f96c4e16c9389e8e96209dab9fd4513cb9b71c57b641a3a1e1e7e94926",
  },
  {
    id: "MINE_COUNTS_V2_1",
    token: "YES_APPLY_PRODUCTION_SUPPORT_MINE_SCOPED_COUNTS_V2_1",
    forward: "docs/platform/sql-candidates/platform_support_mine_scoped_counts_v2_1.sql",
    expect: "dd7afdc4a05f0faa377bee5f39667262897efe4b49f64bd0441bd8c45932d9f1",
    rollback: "docs/platform/sql-candidates/platform_support_mine_scoped_counts_v2_1_rollback.sql",
    rollbackExpect: "a39472c820a450eb3d2100481eaee85568c79fed3a6a6473be4445999b799872",
  },
  {
    id: "SELLER_GROUPS_V1",
    token: "YES_APPLY_PRODUCTION_TCM_SELLER_GROUPS_CORE_V1",
    forward: "docs/platform/sql-candidates/staging_tcm_seller_groups_core_v1.sql",
    expect: "8c058be2c191f8a5492ed4ad31aaba12551bef4ed9f52fed3394d0ead8b0b9ae",
    rollback: "docs/platform/sql-candidates/staging_tcm_seller_groups_core_rollback_v1.sql",
    rollbackExpect: "d2bb23cae6191283b9d1ac0d2eaa82dc916c1d727fbddab42678432950e79beb",
    conditional: true,
  },
];

function getToken() {
  if (process.env.SUPABASE_ACCESS_TOKEN) return process.env.SUPABASE_ACCESS_TOKEN.trim();
  const p = path.join(os.homedir(), ".supabase", "access-token");
  if (fs.existsSync(p)) return fs.readFileSync(p, "utf8").trim();
  try {
    return execSync('security find-generic-password -s "Supabase CLI" -w 2>/dev/null', {
      encoding: "utf8",
      timeout: 5000,
    }).trim();
  } catch {
    return null;
  }
}

function shaFile(rel) {
  return createHash("sha256").update(fs.readFileSync(path.join(ROOT, rel))).digest("hex");
}

async function execSql(ref, query) {
  if (ref !== PRODUCTION) throw new Error(`Refusing non-production project ${ref}`);
  if (ref === STAGING) throw new Error("Staging ref refused in production script");
  const token = getToken();
  if (!token) throw new Error("Missing SUPABASE_ACCESS_TOKEN / CLI token");
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`SQL HTTP ${res.status}: ${text.slice(0, 2500)}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function first(rows) {
  return Array.isArray(rows) ? rows[0] : rows;
}

const results = [];
function rec(id, status, detail = "") {
  results.push({ id, status, detail });
  console.log(`${status} ${id}${detail ? ` — ${detail}` : ""}`);
}

function extractMarkers(def) {
  const d = def || "";
  return {
    channel_web_partner: /in\s*\(\s*'web'\s*,\s*'partner'\s*\)/.test(d),
    merchant: /'merchant'/.test(d),
    waiting_internal: /waiting_internal/.test(d),
    critical_urgent_only:
      /in\s*\(\s*'critical'\s*,\s*'urgent'\s*\)/.test(d) &&
      !/in\s*\(\s*'critical'\s*,\s*'urgent'\s*,\s*'high'\s*\)/.test(d),
    high_separate: /=\s*'high'/.test(d) || /priority.*?high/.test(d),
    has_high_key: /'high'\s*,\s*v_high/.test(d) || /'high',\s*v_high/.test(d) || /'high', v_high/.test(d),
    open_bucket: /status in\s*\(\s*'open'\s*,\s*'in_review'\s*,\s*'reopened'\s*\)/.test(d),
    needs_new: /'in_progress'\s*,\s*'new'/.test(d),
    internal_error_json: /'internal_error'/.test(d),
    uuid_default_null: /p_assigned_support_owner_id\s+uuid\s+default\s+null/i.test(d),
  };
}

async function preflight() {
  fs.mkdirSync(OUT, { recursive: true });
  const rows = await execSql(
    PRODUCTION,
    `select jsonb_build_object(
      'counts', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'identity', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
          'owner', pg_get_userbyid(p.proowner),
          'acl', coalesce(p.proacl::text, '<default>'),
          'def', pg_get_functiondef(p.oid),
          'def_sha256', encode(digest(pg_get_functiondef(p.oid), 'sha256'), 'hex')
        ) order by pg_get_function_identity_arguments(p.oid)), '[]'::jsonb)
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'get_platform_app_portal_support_request_counts'
      ),
      'gacc_center', (
        select jsonb_build_object(
          'identity', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
          'owner', pg_get_userbyid(p.proowner),
          'acl', coalesce(p.proacl::text, '<default>'),
          'def', pg_get_functiondef(p.oid),
          'def_sha256', encode(digest(pg_get_functiondef(p.oid), 'sha256'), 'hex')
        )
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'get_global_announcement_center'
        limit 1
      ),
      'gacc_build_row', (
        select jsonb_build_object(
          'identity', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
          'owner', pg_get_userbyid(p.proowner),
          'acl', coalesce(p.proacl::text, '<default>'),
          'def', pg_get_functiondef(p.oid),
          'def_sha256', encode(digest(pg_get_functiondef(p.oid), 'sha256'), 'hex'),
          'anon_exec', has_function_privilege('anon', p.oid, 'EXECUTE'),
          'authenticated_exec', has_function_privilege('authenticated', p.oid, 'EXECUTE'),
          'public_exec', has_function_privilege('public', p.oid, 'EXECUTE')
        )
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = '_gacc272_build_row'
        limit 1
      ),
      'seller_groups_table', to_regclass('public.tcm_seller_groups') is not null,
      'seller_group_rpcs', (
        select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname like 'tcm_seller_group%'
      ),
      'deps', jsonb_build_object(
        'tcm_require_program', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='_tcm_require_program'),
        'tcm_is_tenant_admin', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='_tcm_is_tenant_admin'),
        'mta_app_user_id', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='_mta_app_user_id')
      ),
      'announcement_row_count', (select count(*)::int from public.global_announcements),
      'announcement_audit_count', (select count(*)::int from public.global_announcement_audit_logs)
    ) as probe;`,
  );
  const probe = first(rows)?.probe ?? first(rows);
  fs.writeFileSync(path.join(OUT, "preflight_probe.json"), JSON.stringify(probe, null, 2));

  const zeroArg = (probe.counts || []).find(
    (c) => c.identity === "get_platform_app_portal_support_request_counts()",
  );
  if (!zeroArg?.def) throw new Error("PREFLIGHT FAIL: zero-arg counts missing");
  const live = extractMarkers(zeroArg.def);
  const v21 = fs.readFileSync(path.join(ROOT, OPS[1].forward), "utf8");
  // Compare null-path semantics of V2.1 to live All (ignore uuid wrapper bits)
  const v21Markers = extractMarkers(v21);
  const mineOk =
    live.channel_web_partner === v21Markers.channel_web_partner &&
    live.merchant === false &&
    v21Markers.merchant === false &&
    live.waiting_internal === false &&
    live.critical_urgent_only === true &&
    v21Markers.critical_urgent_only === true &&
    live.high_separate === true &&
    v21Markers.high_separate === true &&
    live.open_bucket === true &&
    live.needs_new === true &&
    !live.uuid_default_null;

  fs.writeFileSync(
    path.join(OUT, "preflight_mine_compare.json"),
    JSON.stringify({ live, v21Markers, mineOk, live_def_sha256: zeroArg.def_sha256 }, null, 2),
  );

  if (!mineOk) {
    throw new Error(
      `PREFLIGHT STOP: Production All counts markers mismatch V2.1 — ${JSON.stringify({ live, v21Markers })}`,
    );
  }
  rec("PREFLIGHT_MINE_ALL_MATCH", "PASS", zeroArg.def_sha256);

  const centerDef = probe.gacc_center?.def || "";
  rec(
    "PREFLIGHT_ANNOUNCEMENT_WRITES_PRESENT",
    /\bINSERT\b/i.test(centerDef) || /\bUPDATE\b/i.test(centerDef) ? "PASS" : "INFO",
    `insert=${/\bINSERT\b/i.test(centerDef)} update=${/\bUPDATE\b/i.test(centerDef)}`,
  );
  rec(
    "PREFLIGHT_BUILD_ROW_OPEN",
    probe.gacc_build_row?.public_exec || probe.gacc_build_row?.anon_exec ? "PASS" : "INFO",
    JSON.stringify({
      acl: probe.gacc_build_row?.acl,
      anon: probe.gacc_build_row?.anon_exec,
      auth: probe.gacc_build_row?.authenticated_exec,
      pub: probe.gacc_build_row?.public_exec,
    }),
  );
  rec(
    "PREFLIGHT_COUNTS",
    "PASS",
    `rows=${(probe.counts || []).length} audit=${probe.announcement_audit_count} announcements=${probe.announcement_row_count}`,
  );
  rec(
    "PREFLIGHT_SELLER",
    "PASS",
    `table=${probe.seller_groups_table} rpcs=${probe.seller_group_rpcs} deps=${JSON.stringify(probe.deps)}`,
  );

  // Recovery snapshot of live defs
  fs.writeFileSync(
    path.join(OUT, "recovery_snapshot_defs.json"),
    JSON.stringify(
      {
        captured_at: new Date().toISOString(),
        counts: probe.counts,
        gacc_center: probe.gacc_center,
        gacc_build_row: probe.gacc_build_row,
      },
      null,
      2,
    ),
  );

  return probe;
}

async function postflight(pre) {
  const rows = await execSql(
    PRODUCTION,
    `select jsonb_build_object(
      'counts_overloads', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'identity', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
          'acl', coalesce(p.proacl::text, '<default>')
        ) order by pg_get_function_identity_arguments(p.oid)), '[]'::jsonb)
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'get_platform_app_portal_support_request_counts'
      ),
      'gacc_center', (
        select jsonb_build_object(
          'acl', coalesce(p.proacl::text, '<default>'),
          'has_insert', pg_get_functiondef(p.oid) ~* '\\mINSERT\\M',
          'has_update', pg_get_functiondef(p.oid) ~* '\\mUPDATE\\M',
          'delivery_count', pg_get_functiondef(p.oid) ~* 'count\\(\\s*delivery_success_rate\\s*\\)',
          'anon_exec', has_function_privilege('anon', p.oid, 'EXECUTE'),
          'public_exec', has_function_privilege('public', p.oid, 'EXECUTE'),
          'authenticated_exec', has_function_privilege('authenticated', p.oid, 'EXECUTE')
        )
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'get_global_announcement_center'
        limit 1
      ),
      'gacc_build_row', (
        select jsonb_build_object(
          'acl', coalesce(p.proacl::text, '<default>'),
          'has_admin', pg_get_functiondef(p.oid) ~ '_gacc272_require_platform_admin',
          'anon_exec', has_function_privilege('anon', p.oid, 'EXECUTE'),
          'authenticated_exec', has_function_privilege('authenticated', p.oid, 'EXECUTE'),
          'public_exec', has_function_privilege('public', p.oid, 'EXECUTE')
        )
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = '_gacc272_build_row'
        limit 1
      ),
      'seller_groups_table', to_regclass('public.tcm_seller_groups') is not null,
      'announcement_row_count', (select count(*)::int from public.global_announcements),
      'announcement_audit_count', (select count(*)::int from public.global_announcement_audit_logs)
    ) as probe;`,
  );
  const probe = first(rows)?.probe ?? first(rows);
  fs.writeFileSync(path.join(OUT, "postflight.json"), JSON.stringify(probe, null, 2));

  if (probe.gacc_center?.has_insert === false && probe.gacc_center?.has_update === false) {
    rec("POST_ANNOUNCEMENT_NO_WRITES", "PASS");
  } else rec("POST_ANNOUNCEMENT_NO_WRITES", "FAIL", JSON.stringify(probe.gacc_center));

  if (probe.gacc_center?.delivery_count === true) rec("POST_DELIVERY_COUNT", "PASS");
  else rec("POST_DELIVERY_COUNT", "FAIL", JSON.stringify(probe.gacc_center));

  if (
    probe.gacc_build_row?.has_admin &&
    !probe.gacc_build_row?.anon_exec &&
    !probe.gacc_build_row?.authenticated_exec &&
    !probe.gacc_build_row?.public_exec
  ) {
    rec("POST_BUILD_ROW_LEAST_PRIVILEGE", "PASS");
  } else rec("POST_BUILD_ROW_LEAST_PRIVILEGE", "FAIL", JSON.stringify(probe.gacc_build_row));

  if (probe.gacc_center?.anon_exec === false && probe.gacc_center?.public_exec === false) {
    rec("POST_CENTER_ACL", "PASS");
  } else rec("POST_CENTER_ACL", "FAIL", JSON.stringify(probe.gacc_center));

  const counts = probe.counts_overloads || [];
  const hasZero = counts.some((c) => c.identity === "get_platform_app_portal_support_request_counts()");
  const hasUuid = counts.some((c) =>
    String(c.identity).includes("p_assigned_support_owner_id uuid"),
  );
  if (hasZero && hasUuid) rec("POST_MINE_OVERLOADS", "PASS", JSON.stringify(counts));
  else rec("POST_MINE_OVERLOADS", "FAIL", JSON.stringify(counts));

  if (probe.seller_groups_table) rec("POST_SELLER_TABLE", "PASS");
  else rec("POST_SELLER_TABLE", "FAIL");

  // Data preservation: announcement counts should not drop; audit may stay same on empty GET
  if (probe.announcement_row_count >= (pre.announcement_row_count ?? 0)) {
    rec(
      "POST_DATA_PRESERVED",
      "PASS",
      `announcements ${pre.announcement_row_count}->${probe.announcement_row_count}; audit ${pre.announcement_audit_count}->${probe.announcement_audit_count}`,
    );
  } else {
    rec(
      "POST_DATA_PRESERVED",
      "FAIL",
      `announcements ${pre.announcement_row_count}->${probe.announcement_row_count}`,
    );
  }

  return probe;
}

async function main() {
  console.log(`Production consolidated apply → ${PRODUCTION}`);
  console.log(`Approved pack commit c2cb6448fe34b9f57c52157f67ee8277e51f2be3`);

  for (const op of OPS) {
    const f = shaFile(op.forward);
    const r = shaFile(op.rollback);
    if (f !== op.expect) throw new Error(`${op.id} forward SHA mismatch ${f}`);
    if (r !== op.rollbackExpect) throw new Error(`${op.id} rollback SHA mismatch ${r}`);
    rec(`SHA_${op.id}`, "PASS", f);
  }

  const pre = await preflight();

  // 1 Announcement
  await execSql(PRODUCTION, fs.readFileSync(path.join(ROOT, OPS[0].forward), "utf8"));
  rec("APPLY_ANNOUNCEMENT_V3", "PASS", OPS[0].token);

  // 2 Mine
  await execSql(PRODUCTION, fs.readFileSync(path.join(ROOT, OPS[1].forward), "utf8"));
  rec("APPLY_MINE_COUNTS_V2_1", "PASS", OPS[1].token);

  // 3 Seller groups conditional
  if (pre.seller_groups_table || (pre.seller_group_rpcs ?? 0) > 0) {
    rec("APPLY_SELLER_GROUPS_V1", "SKIP", "already installed — verified present");
  } else {
    if (!pre.deps?.tcm_require_program || !pre.deps?.tcm_is_tenant_admin || !pre.deps?.mta_app_user_id) {
      throw new Error(`Seller groups deps missing: ${JSON.stringify(pre.deps)}`);
    }
    await execSql(PRODUCTION, fs.readFileSync(path.join(ROOT, OPS[2].forward), "utf8"));
    rec("APPLY_SELLER_GROUPS_V1", "PASS", OPS[2].token);
  }

  rec("VOC_REPLAY", "SKIP", "forbidden");

  await postflight(pre);

  const summary = {
    ok: results.every((r) => r.status === "PASS" || r.status === "SKIP" || r.status === "INFO"),
    env: PRODUCTION,
    pack_commit: "c2cb6448fe34b9f57c52157f67ee8277e51f2be3",
    results,
  };
  // Fail hard on FAIL statuses
  if (results.some((r) => r.status === "FAIL")) summary.ok = false;
  fs.writeFileSync(path.join(OUT, "apply_summary.json"), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify({ ok: summary.ok, results }, null, 2));
  if (!summary.ok) process.exit(1);
}

main().catch((err) => {
  console.error(String(err?.stack || err));
  process.exit(1);
});
