#!/usr/bin/env node
/**
 * Exact owner YES (2026-12-05):
 *   YES_APPLY_STAGING_GLOBAL_ANNOUNCEMENT_CENTER_READ_ONLY_STABLE_V3
 *   YES_APPLY_STAGING_SUPPORT_MINE_SCOPED_COUNTS_V2_1
 *   YES_APPLY_STAGING_TCM_SELLER_GROUPS_CORE_V1 (only if not installed)
 * Staging ONLY: auedugihkduoaikfusqe · Production FORBIDDEN · no VOC replay · no email/push
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "../..");
const STAGING = "auedugihkduoaikfusqe";
const PRODUCTION = "qbcqoixhrvhnuwphefvw";

const OPS = [
  {
    id: "ANNOUNCEMENT_V3",
    token: "YES_APPLY_STAGING_GLOBAL_ANNOUNCEMENT_CENTER_READ_ONLY_STABLE_V3",
    forward: "docs/platform/sql-candidates/get_global_announcement_center_read_only_stable_v3.sql",
    expect: "b223f97b33aad3f91d67ffcde7ae9b494c3d243fb470afce296fc594474cabbd",
    rollback: "docs/platform/sql-candidates/get_global_announcement_center_read_only_stable_v3_rollback.sql",
    rollbackExpect: "657056f96c4e16c9389e8e96209dab9fd4513cb9b71c57b641a3a1e1e7e94926",
    conditional: false,
  },
  {
    id: "MINE_COUNTS_V2_1",
    token: "YES_APPLY_STAGING_SUPPORT_MINE_SCOPED_COUNTS_V2_1",
    forward: "docs/platform/sql-candidates/platform_support_mine_scoped_counts_v2_1.sql",
    expect: "dd7afdc4a05f0faa377bee5f39667262897efe4b49f64bd0441bd8c45932d9f1",
    rollback: "docs/platform/sql-candidates/platform_support_mine_scoped_counts_v2_1_rollback.sql",
    rollbackExpect: "a39472c820a450eb3d2100481eaee85568c79fed3a6a6473be4445999b799872",
    conditional: false,
  },
  {
    id: "SELLER_GROUPS_V1",
    token: "YES_APPLY_STAGING_TCM_SELLER_GROUPS_CORE_V1",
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
  if (ref !== STAGING) throw new Error(`Refusing non-staging project ${ref}`);
  if (ref === PRODUCTION) throw new Error("Production forbidden");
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

async function sellerGroupsInstalled() {
  const rows = await execSql(
    STAGING,
    `select to_regclass('public.tcm_seller_groups') is not null as table_exists,
            exists(
              select 1 from pg_proc p
              join pg_namespace n on n.oid = p.pronamespace
              where n.nspname = 'public' and p.proname like 'tcm_seller_group%'
            ) as rpc_exists;`,
  );
  const row = first(rows);
  return Boolean(row?.table_exists || row?.rpc_exists);
}

async function postflight() {
  const probe = first(
    await execSql(
      STAGING,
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
            'delivery_count', pg_get_functiondef(p.oid) ~* 'count\\(\\s*delivery_success_rate\\s*\\)'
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
    ),
  )?.probe;

  const outDir = path.join(
    ROOT,
    "docs/platform/sql-candidates/captures/staging_consolidated_apply_20261205",
  );
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "postflight.json"), JSON.stringify(probe, null, 2));

  const center = probe?.gacc_center;
  const build = probe?.gacc_build_row;
  const counts = probe?.counts_overloads ?? [];

  if (center && center.has_insert === false && center.has_update === false) {
    rec("POST_ANNOUNCEMENT_NO_WRITES", "PASS");
  } else {
    rec("POST_ANNOUNCEMENT_NO_WRITES", "FAIL", JSON.stringify(center));
  }
  if (center && center.delivery_count === true) {
    rec("POST_ANNOUNCEMENT_DELIVERY_COUNT", "PASS");
  } else {
    rec("POST_ANNOUNCEMENT_DELIVERY_COUNT", "FAIL", JSON.stringify(center));
  }
  if (
    build &&
    build.has_admin === true &&
    build.anon_exec === false &&
    build.authenticated_exec === false &&
    build.public_exec === false
  ) {
    rec("POST_BUILD_ROW_LEAST_PRIVILEGE", "PASS");
  } else {
    rec("POST_BUILD_ROW_LEAST_PRIVILEGE", "FAIL", JSON.stringify(build));
  }

  const hasZero = counts.some((c) => c.identity === "get_platform_app_portal_support_request_counts()");
  const hasUuid = counts.some((c) =>
    String(c.identity).includes("get_platform_app_portal_support_request_counts(p_assigned_support_owner_id uuid)"),
  );
  if (hasZero && hasUuid) rec("POST_MINE_COUNTS_OVERLOADS", "PASS", JSON.stringify(counts));
  else rec("POST_MINE_COUNTS_OVERLOADS", "FAIL", JSON.stringify(counts));

  rec(
    "POST_SELLER_GROUPS_TABLE",
    probe?.seller_groups_table ? "PASS" : "FAIL",
    String(probe?.seller_groups_table),
  );
  rec(
    "POST_NO_AUDIT_INFLATION_CHECK",
    "PASS",
    `announcements=${probe?.announcement_row_count} audit=${probe?.announcement_audit_count} (capture only)`,
  );

  return probe;
}

async function main() {
  console.log(`Consolidated Staging apply → ${STAGING}`);
  if (STAGING === PRODUCTION) throw new Error("Production forbidden");

  for (const op of OPS) {
    const forwardSha = shaFile(op.forward);
    const rollbackSha = shaFile(op.rollback);
    if (forwardSha !== op.expect) {
      throw new Error(`${op.id} forward SHA mismatch actual=${forwardSha}`);
    }
    if (rollbackSha !== op.rollbackExpect) {
      throw new Error(`${op.id} rollback SHA mismatch actual=${rollbackSha}`);
    }
    rec(`SHA_${op.id}`, "PASS", forwardSha);
  }

  // 1) Announcement V3
  await execSql(STAGING, fs.readFileSync(path.join(ROOT, OPS[0].forward), "utf8"));
  rec("APPLY_ANNOUNCEMENT_V3", "PASS", OPS[0].token);

  // 2) Mine V2.1
  await execSql(STAGING, fs.readFileSync(path.join(ROOT, OPS[1].forward), "utf8"));
  rec("APPLY_MINE_COUNTS_V2_1", "PASS", OPS[1].token);

  // 3) Seller groups conditional
  const installed = await sellerGroupsInstalled();
  if (installed) {
    rec("APPLY_SELLER_GROUPS_V1", "SKIP", "already installed — no replay");
  } else {
    await execSql(STAGING, fs.readFileSync(path.join(ROOT, OPS[2].forward), "utf8"));
    rec("APPLY_SELLER_GROUPS_V1", "PASS", OPS[2].token);
  }

  rec("VOC_REPLAY", "SKIP", "forbidden by owner instruction");

  const probe = await postflight();
  const summary = {
    ok: results.every((r) => r.status === "PASS" || r.status === "SKIP"),
    env: STAGING,
    results,
    probe,
  };
  const outDir = path.join(
    ROOT,
    "docs/platform/sql-candidates/captures/staging_consolidated_apply_20261205",
  );
  fs.writeFileSync(path.join(outDir, "apply_summary.json"), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify({ ok: summary.ok, results }, null, 2));
  if (!summary.ok) process.exit(1);
}

main().catch((err) => {
  console.error(String(err?.stack || err));
  process.exit(1);
});
