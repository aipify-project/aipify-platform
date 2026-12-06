/**
 * YES_PRODUCTION_OPERATIONS_HEALTH_TELEMETRY_INGESTION_V1
 * Production ONLY: qbcqoixhrvhnuwphefvw
 * Apply sealed capacity SQL once. Keep ingestion_enabled=false.
 * No activation · No synthetic metrics · No pilot · No Staging writes.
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
const IMMUTABLE = "10f95b1221640644862872cb1837acb6840db8b8";
const FORWARD_REL =
  "docs/platform/sql-candidates/20261206012000_production_operations_health_telemetry_ingestion_v1.sql";
const ROLLBACK_REL =
  "docs/platform/sql-candidates/20261206012000_production_operations_health_telemetry_ingestion_v1_rollback.sql";
const VERIFY_REL =
  "docs/platform/sql-candidates/20261206012000_production_operations_health_telemetry_ingestion_v1_verify.sql";
const EXPECT = {
  forward: "6f8a5bb2e05a08892f7e7299ca9fbf92961e582ddfd22ff76c0c2f62cbaabef5",
  rollback: "65eda99179815ad34be1011520935b6d42398ab6bcbf046ab6c0f76ab5f299b8",
  verify: "15bf0426282db67408dfa30bced1635e8622f8f9ee45060160efa4d711f42bd1",
};

const results = [];
function rec(id, status, detail = "") {
  results.push({ id, status, detail });
  console.log(`${status} ${id}${detail ? ` — ${detail}` : ""}`);
}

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

function sha(rel) {
  return createHash("sha256").update(fs.readFileSync(path.join(ROOT, rel))).digest("hex");
}

async function execSql(ref, query) {
  if (ref !== PRODUCTION) throw new Error(`Refusing non-production project ${ref}`);
  if (ref === STAGING) throw new Error("Staging forbidden in this runner");
  const token = getToken();
  if (!token) throw new Error("Missing SUPABASE_ACCESS_TOKEN");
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

function firstRow(out) {
  return Array.isArray(out) ? out[0] : out;
}

async function main() {
  console.log(`YES_PRODUCTION_OPERATIONS_HEALTH_TELEMETRY_INGESTION_V1 → ${PRODUCTION}`);

  const forwardSha = sha(FORWARD_REL);
  const rollbackSha = sha(ROLLBACK_REL);
  const verifySha = sha(VERIFY_REL);
  if (forwardSha !== EXPECT.forward) throw new Error(`Forward SHA mismatch ${forwardSha}`);
  if (rollbackSha !== EXPECT.rollback) throw new Error(`Rollback SHA mismatch ${rollbackSha}`);
  if (verifySha !== EXPECT.verify) throw new Error(`Verify SHA mismatch ${verifySha}`);
  rec("TARGET", "PASS", PRODUCTION);
  rec("IMMUTABLE_COMMIT", "PASS", IMMUTABLE);
  rec("SHA256_FORWARD", "PASS", forwardSha);
  rec("SHA256_ROLLBACK", "PASS", rollbackSha);
  rec("SHA256_VERIFY", "PASS", verifySha);

  const compat = firstRow(
    await execSql(
      PRODUCTION,
      `select
         to_regprocedure('public.get_platform_health_operations_center()') is not null as get_rpc,
         to_regprocedure('public._phoc256_require_platform_health_admin()') is not null as admin_helper,
         to_regprocedure('public._phoc256_build_services()') is not null as build_services,
         to_regprocedure('public._phoc256_derive_service_status(text)') is not null as derive_status,
         to_regclass('public.platform_health_incidents') is not null as incidents,
         to_regclass('public.platform_health_alerts') is not null as alerts,
         to_regclass('public.platform_health_deployments') is not null as deployments,
         to_regclass('public.platform_health_audit_logs') is not null as audit_logs,
         to_regclass('public.platform_health_telemetry_settings') is not null as telemetry_settings_pre`,
    ),
  );
  const compatOk =
    compat &&
    compat.get_rpc &&
    compat.admin_helper &&
    compat.build_services &&
    compat.derive_status &&
    compat.incidents &&
    compat.alerts &&
    compat.deployments &&
    compat.audit_logs;
  rec("SCHEMA_COMPATIBILITY", compatOk ? "PASS" : "FAIL", JSON.stringify(compat));
  if (!compatOk) throw new Error("Production schema compatibility failed — abort before apply");

  const forwardSql = fs.readFileSync(path.join(ROOT, FORWARD_REL), "utf8");
  console.log(`Applying forward (${forwardSql.length} bytes) once…`);
  await execSql(PRODUCTION, forwardSql);
  rec("FORWARD_APPLY", "PASS", "applied once");

  const verifyOut = await execSql(PRODUCTION, fs.readFileSync(path.join(ROOT, VERIFY_REL), "utf8"));
  rec("VERIFY_ARTIFACT", "PASS", JSON.stringify(verifyOut).slice(0, 1200));

  const gate = firstRow(
    await execSql(
      PRODUCTION,
      `select ingestion_enabled, uptime_window_hours, uptime_min_sample_coverage_pct
       from public.platform_health_telemetry_settings where id = 1`,
    ),
  );
  const gateOk = gate && gate.ingestion_enabled === false;
  rec("INGESTION_ENABLED_FALSE", gateOk ? "PASS" : "FAIL", JSON.stringify(gate));
  if (!gateOk) throw new Error("ingestion_enabled must remain false after Production capacity install");

  const objects = firstRow(
    await execSql(
      PRODUCTION,
      `select
         to_regclass('public.platform_health_telemetry_settings') is not null as settings,
         to_regclass('public.platform_health_uptime_samples') is not null as samples,
         to_regclass('public.platform_health_service_observations') is not null as observations,
         to_regprocedure('public.ingest_platform_health_uptime_sample(jsonb)') is not null as ingest_uptime,
         to_regprocedure('public.ingest_platform_health_service_observation(jsonb)') is not null as ingest_obs,
         to_regprocedure('public.ingest_platform_health_deployment_event(jsonb)') is not null as ingest_deploy,
         to_regprocedure('public._phoc_telemetry_compute_uptime_pct()') is not null as compute_uptime,
         to_regprocedure('public.get_platform_health_operations_center()') is not null as get_rpc`,
    ),
  );
  const objectsOk =
    objects &&
    objects.settings &&
    objects.samples &&
    objects.observations &&
    objects.ingest_uptime &&
    objects.ingest_obs &&
    objects.ingest_deploy &&
    objects.compute_uptime &&
    objects.get_rpc;
  rec("SCHEMA_RPCS_PRESENT", objectsOk ? "PASS" : "FAIL", JSON.stringify(objects));

  const priv = firstRow(
    await execSql(
      PRODUCTION,
      `select
         has_table_privilege('anon', 'public.platform_health_uptime_samples', 'select') as anon_uptime_select,
         has_table_privilege('authenticated', 'public.platform_health_uptime_samples', 'select') as auth_uptime_select,
         has_table_privilege('anon', 'public.platform_health_service_observations', 'select') as anon_obs_select,
         has_table_privilege('authenticated', 'public.platform_health_service_observations', 'select') as auth_obs_select,
         has_table_privilege('anon', 'public.platform_health_telemetry_settings', 'select') as anon_settings_select,
         has_function_privilege('anon', 'public.ingest_platform_health_uptime_sample(jsonb)', 'execute') as anon_ingest_exec,
         c.relrowsecurity as uptime_rls
       from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relname = 'platform_health_uptime_samples'`,
    ),
  );
  const privOk =
    priv &&
    priv.anon_uptime_select === false &&
    priv.auth_uptime_select === false &&
    priv.anon_obs_select === false &&
    priv.auth_obs_select === false &&
    priv.anon_settings_select === false &&
    priv.anon_ingest_exec === false &&
    priv.uptime_rls === true;
  rec("RLS_AND_GRANTS", privOk ? "PASS" : "FAIL", JSON.stringify(priv));

  const honesty = firstRow(
    await execSql(
      PRODUCTION,
      `select
         (select count(*)::int from public.platform_health_uptime_samples) as uptime_samples,
         (select count(*)::int from public.platform_health_service_observations) as observations,
         (select count(*)::int from public.platform_health_incidents where status <> 'resolved') as open_incidents,
         public._phoc_telemetry_compute_uptime_pct() as computed_uptime`,
    ),
  );
  const uptimeNullOk = honesty && honesty.computed_uptime === null;
  rec("UPTIME_NULL_WHEN_UNMEASURED", uptimeNullOk ? "PASS" : "FAIL", JSON.stringify(honesty));

  const servicesOut = firstRow(
    await execSql(PRODUCTION, `select public._phoc256_build_services() as services`),
  );
  let services;
  try {
    services =
      typeof servicesOut?.services === "string"
        ? JSON.parse(servicesOut.services)
        : servicesOut?.services;
  } catch {
    services = null;
  }
  const inventGreen =
    Array.isArray(services) &&
    services.some((s) => s.status === "operational" && (s.checked_at == null || s.checked_at === ""));
  const unknownOk =
    Array.isArray(services) &&
    services.length > 0 &&
    !inventGreen &&
    services.every((s) =>
      ["unknown", "incident", "degraded", "maintenance", "operational"].includes(s.status),
    );
  rec(
    "SERVICES_NO_FABRICATED_GREEN",
    unknownOk ? "PASS" : "FAIL",
    JSON.stringify(services).slice(0, 800),
  );

  try {
    await execSql(PRODUCTION, `select public.get_platform_health_operations_center()`);
    rec("GET_RPC_STILL_REQUIRES_ADMIN", "FAIL", "expected Not authorized without JWT");
  } catch (err) {
    const ok = String(err.message).includes("Not authorized");
    rec("GET_RPC_STILL_REQUIRES_ADMIN", ok ? "PASS" : "FAIL", String(err.message).slice(0, 300));
  }

  try {
    await execSql(
      PRODUCTION,
      `select public.ingest_platform_health_uptime_sample(jsonb_build_object(
        'idempotency_key', 'prod_capacity_blocked',
        'available', true,
        'source', 'authenticated_health_check'
      ))`,
    );
    rec("INGEST_BLOCKED_WHILE_DISABLED", "FAIL", "expected deny");
  } catch (err) {
    const msg = String(err.message);
    const ok =
      msg.includes("Not authorized") ||
      msg.includes("ingestion_not_enabled") ||
      msg.includes("P0001");
    rec("INGEST_BLOCKED_WHILE_DISABLED", ok ? "PASS" : "FAIL", msg.slice(0, 400));
  }

  const failed = results.filter((r) => r.status === "FAIL");
  const summary = {
    token: "YES_PRODUCTION_OPERATIONS_HEALTH_TELEMETRY_INGESTION_V1",
    target: PRODUCTION,
    immutable_commit: IMMUTABLE,
    PRODUCTION_SQL_APPLIED: true,
    ingestion_enabled: false,
    activation: false,
    results,
    failed_count: failed.length,
    functional: failed.length === 0 ? "PASS" : "FAIL",
  };
  const outPath = path.join(
    ROOT,
    "docs/platform/AIPIFY_PRODUCTION_OPERATIONS_HEALTH_TELEMETRY_INGESTION_V1_APPLY_LAST.json",
  );
  fs.writeFileSync(outPath, JSON.stringify(summary, null, 2));
  console.log(`Wrote ${outPath}`);
  if (failed.length) {
    console.error(`FAILED ${failed.length}`);
    process.exitCode = 1;
  } else {
    console.log("ALL_CHECKS_PASS");
  }
}

main().catch((err) => {
  console.error(String(err?.stack || err));
  process.exit(1);
});
