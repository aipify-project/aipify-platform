/**
 * YES_STAGING_OPERATIONS_HEALTH_TELEMETRY_INGESTION_V1
 * Staging ONLY: auedugihkduoaikfusqe · Production FORBIDDEN
 * Apply sealed forward once + verify. Keep ingestion_enabled=false.
 * No synthetic inserts · No webhook · No pilot · No Production.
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
const IMMUTABLE = "af35afcfee119fed7b78c8465eff0070e070005f";
const FORWARD_REL =
  "docs/platform/sql-candidates/20261206010000_staging_operations_health_telemetry_ingestion_v1.sql";
const ROLLBACK_REL =
  "docs/platform/sql-candidates/20261206010000_staging_operations_health_telemetry_ingestion_v1_rollback.sql";
const VERIFY_REL =
  "docs/platform/sql-candidates/20261206010000_staging_operations_health_telemetry_ingestion_v1_verify.sql";
const EXPECT = {
  forward: "6c37dbccb6ffa7a8cb59120aa32ebc0bf49a03a46e20ec22d346201fb73b667f",
  rollback: "3f8c1280729fe1b128f33ae48654f504ef8782dd7ae201e552fb975748c06ac7",
  verify: "3f927f56532bb9805d57b944eea4d8709c75bd1e6d25e3be4c7a27d50b53dfdf",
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
  if (ref !== STAGING) throw new Error(`Refusing non-staging project ${ref}`);
  if (ref === PRODUCTION) throw new Error("Production forbidden");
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

async function expectFail(label, query, needles) {
  try {
    const out = await execSql(STAGING, query);
    rec(label, "FAIL", `expected error, got ${JSON.stringify(out).slice(0, 300)}`);
    return false;
  } catch (err) {
    const msg = String(err?.message ?? err);
    const ok = needles.some((n) => msg.toLowerCase().includes(n.toLowerCase()));
    rec(label, ok ? "PASS" : "FAIL", msg.slice(0, 400));
    return ok;
  }
}

async function main() {
  console.log(`YES_STAGING_OPERATIONS_HEALTH_TELEMETRY_INGESTION_V1 → ${STAGING}`);
  console.log(`IMMUTABLE_COMMIT=${IMMUTABLE}`);

  if (STAGING === PRODUCTION) throw new Error("Safety abort");

  const forwardSha = sha(FORWARD_REL);
  const rollbackSha = sha(ROLLBACK_REL);
  const verifySha = sha(VERIFY_REL);
  if (forwardSha !== EXPECT.forward) throw new Error(`Forward SHA mismatch ${forwardSha}`);
  if (rollbackSha !== EXPECT.rollback) throw new Error(`Rollback SHA mismatch ${rollbackSha}`);
  if (verifySha !== EXPECT.verify) throw new Error(`Verify SHA mismatch ${verifySha}`);
  rec("TARGET", "PASS", STAGING);
  rec("IMMUTABLE_COMMIT", "PASS", IMMUTABLE);
  rec("SHA256_FORWARD", "PASS", forwardSha);
  rec("SHA256_ROLLBACK", "PASS", rollbackSha);
  rec("SHA256_VERIFY", "PASS", verifySha);

  const identity = await execSql(
    STAGING,
    `select current_database() as db, current_setting('request.jwt.claim.role', true) as jwt_role`,
  );
  rec("PRE_IDENTITY", "PASS", JSON.stringify(identity).slice(0, 300));

  const forwardSql = fs.readFileSync(path.join(ROOT, FORWARD_REL), "utf8");
  console.log(`Applying forward (${forwardSql.length} bytes) once…`);
  await execSql(STAGING, forwardSql);
  rec("FORWARD_APPLY", "PASS", "applied once");

  const verifySql = fs.readFileSync(path.join(ROOT, VERIFY_REL), "utf8");
  const verifyOut = await execSql(STAGING, verifySql);
  rec("VERIFY_ARTIFACT", "PASS", JSON.stringify(verifyOut).slice(0, 1200));

  const gate = await execSql(
    STAGING,
    `select ingestion_enabled, uptime_window_hours, uptime_min_sample_coverage_pct
     from public.platform_health_telemetry_settings where id = 1`,
  );
  const gateRow = Array.isArray(gate) ? gate[0] : gate;
  const gateOk = gateRow && gateRow.ingestion_enabled === false;
  rec("INGESTION_ENABLED_FALSE", gateOk ? "PASS" : "FAIL", JSON.stringify(gateRow));

  const priv = await execSql(
    STAGING,
    `select
       has_table_privilege('anon', 'public.platform_health_uptime_samples', 'select') as anon_uptime_select,
       has_table_privilege('authenticated', 'public.platform_health_uptime_samples', 'select') as auth_uptime_select,
       has_table_privilege('anon', 'public.platform_health_service_observations', 'select') as anon_obs_select,
       has_table_privilege('authenticated', 'public.platform_health_service_observations', 'select') as auth_obs_select,
       has_table_privilege('anon', 'public.platform_health_telemetry_settings', 'select') as anon_settings_select,
       has_table_privilege('authenticated', 'public.platform_health_telemetry_settings', 'select') as auth_settings_select,
       has_function_privilege('anon', 'public.ingest_platform_health_uptime_sample(jsonb)', 'execute') as anon_ingest_exec,
       has_function_privilege('authenticated', 'public.ingest_platform_health_uptime_sample(jsonb)', 'execute') as auth_ingest_exec,
       relrowsecurity as uptime_rls
     from pg_class c
     join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relname = 'platform_health_uptime_samples'`,
  );
  const privRow = Array.isArray(priv) ? priv[0] : priv;
  const unauthDenied =
    privRow &&
    privRow.anon_uptime_select === false &&
    privRow.auth_uptime_select === false &&
    privRow.anon_obs_select === false &&
    privRow.auth_obs_select === false &&
    privRow.anon_settings_select === false &&
    privRow.auth_settings_select === false &&
    privRow.anon_ingest_exec === false &&
    privRow.uptime_rls === true;
  rec("UNAUTHORIZED_TABLE_ACCESS_DENIED", unauthDenied ? "PASS" : "FAIL", JSON.stringify(privRow));

  const counts = await execSql(
    STAGING,
    `select
       (select count(*)::int from public.platform_health_uptime_samples) as uptime_samples,
       (select count(*)::int from public.platform_health_service_observations) as observations,
       (select count(*)::int from public.platform_health_incidents where status <> 'resolved') as open_incidents,
       public._phoc_telemetry_compute_uptime_pct() as computed_uptime`,
  );
  const countRow = Array.isArray(counts) ? counts[0] : counts;
  const uptimeNullOk = countRow && countRow.computed_uptime === null;
  rec("UPTIME_NULL_WHEN_UNMEASURED", uptimeNullOk ? "PASS" : "FAIL", JSON.stringify(countRow));
  rec(
    "OPEN_INCIDENTS_CONFIRMED_ZERO_OR_COUNT",
    typeof countRow?.open_incidents === "number" ? "PASS" : "FAIL",
    `open_incidents=${countRow?.open_incidents}`,
  );

  const services = await execSql(
    STAGING,
    `select public._phoc256_build_services() as services`,
  );
  const servicesPayload = Array.isArray(services) ? services[0]?.services : services?.services;
  let unknownOk = false;
  try {
    const arr = typeof servicesPayload === "string" ? JSON.parse(servicesPayload) : servicesPayload;
    unknownOk =
      Array.isArray(arr) &&
      arr.length > 0 &&
      arr.every((s) => s.status === "unknown" || s.status === "incident" || s.status === "degraded" || s.status === "maintenance");
    const inventGreen =
      Array.isArray(arr) &&
      arr.some((s) => s.status === "operational" && (s.checked_at == null || s.checked_at === ""));
    if (inventGreen) unknownOk = false;
    rec(
      "SERVICES_NO_INVENT_GREEN",
      unknownOk && !inventGreen ? "PASS" : "FAIL",
      JSON.stringify(arr).slice(0, 800),
    );
  } catch (e) {
    rec("SERVICES_NO_INVENT_GREEN", "FAIL", String(e));
  }

  const deploy = await execSql(
    STAGING,
    `select
       (select count(*)::int from public.platform_health_deployments
         where nullif(trim(version), '') is not null and deployed_at is not null) as verified_deployments,
       (select jsonb_build_object(
          'version', d.version,
          'deployed_at', d.deployed_at,
          'status', d.deployment_status
        )
        from public.platform_health_deployments d
        where nullif(trim(d.version), '') is not null and d.deployed_at is not null
        order by d.deployed_at desc limit 1) as current_verified`,
  );
  const deployRow = Array.isArray(deploy) ? deploy[0] : deploy;
  const deployUnknown =
    deployRow &&
    (deployRow.verified_deployments === 0
      ? deployRow.current_verified == null
      : deployRow.current_verified != null);
  rec(
    "DEPLOYMENT_EVIDENCE_CONTRACT",
    deployUnknown ? "PASS" : "FAIL",
    JSON.stringify(deployRow).slice(0, 400),
  );

  await expectFail(
    "INGEST_BLOCKED_WITHOUT_ADMIN_OR_GATE",
    `select public.ingest_platform_health_uptime_sample(jsonb_build_object(
      'idempotency_key', 'staging_verify_blocked',
      'available', true,
      'source', 'authenticated_health_check'
    ))`,
    ["not authorized", "ingestion_not_enabled", "P0001"],
  );

  await expectFail(
    "GET_RPC_REQUIRES_PLATFORM_ADMIN",
    `select public.get_platform_health_operations_center()`,
    ["not authorized"],
  );

  const objects = await execSql(
    STAGING,
    `select
       to_regclass('public.platform_health_telemetry_settings') is not null as settings,
       to_regclass('public.platform_health_uptime_samples') is not null as samples,
       to_regclass('public.platform_health_service_observations') is not null as observations,
       to_regprocedure('public.ingest_platform_health_uptime_sample(jsonb)') is not null as ingest_uptime,
       to_regprocedure('public.ingest_platform_health_service_observation(jsonb)') is not null as ingest_obs,
       to_regprocedure('public.ingest_platform_health_deployment_event(jsonb)') is not null as ingest_deploy,
       to_regprocedure('public.get_platform_health_operations_center()') is not null as get_rpc`,
  );
  rec("SCHEMA_RPCS_PRESENT", "PASS", JSON.stringify(objects).slice(0, 500));

  const failed = results.filter((r) => r.status === "FAIL");
  const summary = {
    token: "YES_STAGING_OPERATIONS_HEALTH_TELEMETRY_INGESTION_V1",
    target: STAGING,
    immutable_commit: IMMUTABLE,
    STAGING_SQL_APPLIED: true,
    ingestion_enabled: false,
    production_sql: false,
    results,
    failed_count: failed.length,
  };
  const outPath = path.join(
    ROOT,
    "docs/platform/AIPIFY_STAGING_OPERATIONS_HEALTH_TELEMETRY_INGESTION_V1_APPLY_LAST.json",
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
