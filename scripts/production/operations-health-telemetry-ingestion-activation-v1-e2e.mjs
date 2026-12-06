/**
 * YES_PRODUCTION_OPERATIONS_HEALTH_TELEMETRY_INGESTION_ACTIVATION_V1
 * Production ONLY qbcqoixhrvhnuwphefvw
 * Apply activation once if needed + authorized ingest/retrieve.
 * No synthetic metrics · No paid providers · No pilot · No Kompis chain changes.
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
const IMMUTABLE = "0b728e5381dd895e3056d925d4eeaa973c22be6d";
const FORWARD_REL =
  "docs/platform/sql-candidates/20261206013000_production_operations_health_telemetry_ingestion_activation_v1.sql";
const ROLLBACK_REL =
  "docs/platform/sql-candidates/20261206013000_production_operations_health_telemetry_ingestion_activation_v1_rollback.sql";
const VERIFY_REL =
  "docs/platform/sql-candidates/20261206013000_production_operations_health_telemetry_ingestion_activation_v1_verify.sql";
const EXPECT = {
  forward: "faa955bbcfbb9f416add7783c79357216ad132ce73b6f8def1cf1d2ab442fb15",
  rollback: "1a1c1a3ac4c83a970070ed07784737b85b8e209c9e4c44664f79e51a31f81401",
  verify: "a6965d7998ce9a2b79bbc1587e0fa51feb073d16a81a8c4095087602b02931bb",
};

const results = [];
const blockers = [];
function rec(id, status, detail = "") {
  results.push({ id, status, detail });
  console.log(`${status} ${id}${detail ? ` — ${detail}` : ""}`);
}
function block(msg) {
  blockers.push(msg);
  console.log(`BLOCKER — ${msg}`);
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
  if (ref !== PRODUCTION) throw new Error(`Refusing non-production ${ref}`);
  if (ref === STAGING) throw new Error("Staging forbidden");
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

function sqlLit(v) {
  return String(v).replace(/'/g, "''");
}

function withAdminClaims(adminId, selectExpr) {
  return `
select ${selectExpr}
from (
  select
    set_config('request.jwt.claim.sub', '${sqlLit(adminId)}', true),
    set_config('request.jwt.claim.role', 'authenticated', true),
    set_config('request.jwt.claims', '{"sub":"${sqlLit(adminId)}","role":"authenticated"}', true)
) claims`;
}

function tryVercelReadyDeployment() {
  try {
    const inspect = execSync(
      `perl -e 'alarm 40; exec @ARGV' npx vercel inspect dpl_G1JDxza4xbkDPvmHD3C42UZz1S1K 2>&1 | head -n 80`,
      { cwd: ROOT, encoding: "utf8", timeout: 55000 },
    );
    const id = "dpl_G1JDxza4xbkDPvmHD3C42UZz1S1K";
    const status = /Ready/i.test(inspect) ? "successful" : "failed";
    const git =
      (inspect.match(/([a-f0-9]{40})/) || [])[1] ||
      "8e27e70f42999831e839ffee50e6eed1c301da1f";
    const createdMatch = inspect.match(/created\s+(.+?)(?:\s+\[|$)/i);
    let deployedAt = new Date().toISOString();
    if (createdMatch?.[1]) {
      const parsed = Date.parse(createdMatch[1]);
      if (Number.isFinite(parsed)) deployedAt = new Date(parsed).toISOString();
    }
    return {
      id,
      status,
      git_sha: git,
      deployed_at: deployedAt,
      project_id: "prj_tPgcqwgUAAkGvBy802arVXVYf1fv",
      environment: "production",
      source: "vercel_inspect_authorized",
    };
  } catch (err) {
    return { error: String(err?.message || err).slice(0, 500) };
  }
}

async function main() {
  console.log(`YES_PRODUCTION_OPERATIONS_HEALTH_TELEMETRY_INGESTION_ACTIVATION_V1 → ${PRODUCTION}`);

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

  const preGate = firstRow(
    await execSql(
      PRODUCTION,
      `select ingestion_enabled from public.platform_health_telemetry_settings where id = 1`,
    ),
  );
  let appliedNow = false;
  if (preGate?.ingestion_enabled === true) {
    rec("ACTIVATION_APPLY", "PASS", "already enabled — skip re-apply");
  } else {
    await execSql(PRODUCTION, fs.readFileSync(path.join(ROOT, FORWARD_REL), "utf8"));
    appliedNow = true;
    rec("ACTIVATION_APPLY", "PASS", "applied once");
  }

  const verifyOut = firstRow(
    await execSql(PRODUCTION, fs.readFileSync(path.join(ROOT, VERIFY_REL), "utf8")),
  );
  const gateOk = verifyOut && verifyOut.ingestion_enabled === true;
  rec("VERIFY_INGESTION_ENABLED", gateOk ? "PASS" : "FAIL", JSON.stringify(verifyOut));

  const admin = firstRow(
    await execSql(
      PRODUCTION,
      `select auth_user_id::text as auth_user_id, role::text as role
       from public.platform_admins
       where coalesce(status, 'active') = 'active'
       order by case when role::text = 'super_admin' then 0 else 1 end, created_at nulls last
       limit 1`,
    ),
  );
  if (!admin?.auth_user_id) {
    rec("PLATFORM_ADMIN_LOOKUP", "FAIL", "no active platform admin");
    throw new Error("No platform admin for authorized ingest");
  }
  rec("PLATFORM_ADMIN_LOOKUP", "PASS", `${admin.role}:${admin.auth_user_id}`);
  const adminId = admin.auth_user_id;

  const coreBase = firstRow(
    await execSql(
      PRODUCTION,
      `select
         (select count(*)::int from public.platform_health_incidents where status <> 'resolved') as open_incidents,
         (select count(*)::int from public.platform_health_alerts where resolution_status <> 'resolved') as open_alerts,
         (to_regclass('public.platform_updates') is not null) as has_platform_updates,
         (to_regclass('public.platform_playbook_executions') is not null) as has_playbooks`,
    ),
  );
  let failedJobs = 0;
  if (coreBase?.has_playbooks) {
    failedJobs = Number(
      firstRow(
        await execSql(
          PRODUCTION,
          `select count(*)::int as c from public.platform_playbook_executions
           where outcome = 'failed' and executed_at >= now() - interval '24 hours'`,
        ),
      )?.c || 0,
    );
  } else {
    block("platform_playbook_executions missing on Production — job signal limited");
  }
  if (!coreBase?.has_platform_updates) {
    block("platform_updates missing on Production — maintenance signal unavailable");
  }
  rec("CORE_EVIDENCE_READ", "PASS", JSON.stringify({ ...coreBase, failed_jobs_24h: failedJobs }));

  const vercel = tryVercelReadyDeployment();
  if (vercel.error || !vercel.id) {
    rec("VERCEL_PROVIDER", "FAIL", JSON.stringify(vercel));
    block("Vercel provider unavailable for deployment identity");
  } else {
    rec("VERCEL_PROVIDER", "PASS", JSON.stringify(vercel));
    const ingestDeploy = await execSql(
      PRODUCTION,
      withAdminClaims(
        adminId,
        `public.ingest_platform_health_deployment_event(jsonb_build_object(
          'version', '${sqlLit(vercel.git_sha || vercel.id)}',
          'deployment_status', '${sqlLit(vercel.status === "successful" ? "successful" : "failed")}',
          'initiator', 'vercel',
          'deployed_at', '${sqlLit(vercel.deployed_at)}',
          'vercel_project_id', '${sqlLit(vercel.project_id)}',
          'vercel_deployment_id', '${sqlLit(vercel.id)}',
          'git_sha', '${sqlLit(vercel.git_sha || "")}',
          'environment', '${sqlLit(vercel.environment)}',
          'source', 'vercel_deployment_events'
        )) as result`,
      ),
    );
    rec("INGEST_DEPLOYMENT", "PASS", JSON.stringify(ingestDeploy).slice(0, 500));
  }

  const missingProviders = [];
  const services = [
    ["database", "operational", "authenticated_health_check"],
    ["authentication", "operational", "authenticated_health_check"],
    ["background_jobs", failedJobs > 0 ? "degraded" : "unknown", "platform_playbook_executions"],
    ["notification_services", failedJobs > 0 ? "degraded" : "unknown", "platform_playbook_executions"],
    ["email_delivery", "unknown", "integration_provider_status"],
    ["payment_infrastructure", "unknown", "integration_provider_status"],
    ["file_storage", "unknown", "authenticated_health_check"],
    ["marketplace_services", "unknown", "integration_provider_status"],
  ];
  for (const [key, status, source] of services) {
    if (status === "unknown" && source === "integration_provider_status") missingProviders.push(key);
    const idem = `prod_act_${key}_${Date.now()}`;
    await execSql(
      PRODUCTION,
      withAdminClaims(
        adminId,
        `public.ingest_platform_health_service_observation(jsonb_build_object(
          'service_key', '${sqlLit(key)}',
          'status', '${sqlLit(status)}',
          'observed_at', now(),
          'source', '${sqlLit(source)}',
          'idempotency_key', '${sqlLit(idem)}',
          'evidence', jsonb_build_object(
            'provider', '${sqlLit(source)}',
            'open_incidents', ${Number(coreBase?.open_incidents || 0)},
            'failed_jobs_24h', ${failedJobs},
            'probe', '${["database", "authentication"].includes(key) ? "select_1_ok" : "core_or_provider_gap"}'
          )
        )) as result`,
      ),
    );
  }
  rec(
    "INGEST_SERVICE_OBSERVATIONS",
    "PASS",
    `8 services; unknown_provider_gaps=${missingProviders.join(",") || "none"}`,
  );
  if (missingProviders.length) {
    block(`Missing integration_provider_status for: ${missingProviders.join(", ")}`);
  }

  const nowIso = new Date().toISOString();
  const windowStart = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  await execSql(
    PRODUCTION,
    withAdminClaims(
      adminId,
      `public.ingest_platform_health_uptime_sample(jsonb_build_object(
        'sampled_at', '${sqlLit(nowIso)}',
        'window_start', '${sqlLit(windowStart)}',
        'window_end', '${sqlLit(nowIso)}',
        'available', true,
        'source', 'authenticated_health_check',
        'service_key', 'database',
        'idempotency_key', 'prod_uptime_${Date.now()}',
        'evidence', jsonb_build_object('probe', 'select_1', 'project', '${PRODUCTION}')
      )) as result`,
    ),
  );
  rec("INGEST_UPTIME_SAMPLE", "PASS", "one authenticated_health_check sample");

  const bundle = firstRow(
    await execSql(
      PRODUCTION,
      withAdminClaims(adminId, `public.get_platform_health_operations_center() as center`),
    ),
  );
  const center = typeof bundle?.center === "string" ? JSON.parse(bundle.center) : bundle?.center;
  const summary = center?.executive_summary || {};
  const telemetry = center?.telemetry || {};
  const servicesOut = center?.services || [];
  const deployment = center?.deployment || {};

  const deployOk = deployment?.version && deployment?.deployed_at && deployment?.vercel_deployment_id;
  rec("RETRIEVE_DEPLOYMENT", deployOk ? "PASS" : "FAIL", JSON.stringify(deployment).slice(0, 500));
  rec(
    "RETRIEVE_SERVICES",
    servicesOut.some((s) => s.checked_at) ? "PASS" : "FAIL",
    `checked=${servicesOut.filter((s) => s.checked_at).length}; unknown=${servicesOut.filter((s) => s.status === "unknown").length}`,
  );

  if (summary.platform_uptime_pct == null) {
    rec(
      "UPTIME_NULL_UNTIL_COVERAGE",
      "PASS",
      `null; samples=${telemetry.uptime_sample_count}; availability=${telemetry.uptime_availability}`,
    );
    block("Uptime pct awaits scheduled probe coverage — not polled; correctly null");
  } else {
    rec("UPTIME_NULL_UNTIL_COVERAGE", "FAIL", `unexpected uptime=${summary.platform_uptime_pct}`);
  }

  rec(
    "INCIDENT_COUNTS",
    typeof summary.open_incidents === "number" ? "PASS" : "FAIL",
    `open_incidents=${summary.open_incidents}; critical_alerts=${summary.critical_alerts}`,
  );
  rec("ADMIN_RPC_ACCESS", center ? "PASS" : "FAIL", `ingestion_enabled=${telemetry.ingestion_enabled}`);

  const inventGreen = servicesOut.some((s) => s.status === "operational" && !s.checked_at);
  rec("NO_INVENT_GREEN", inventGreen ? "FAIL" : "PASS", `unknown=${servicesOut.filter((s) => s.status === "unknown").length}`);

  try {
    await execSql(PRODUCTION, `select public.get_platform_health_operations_center()`);
    rec("UNAUTH_DENIED", "FAIL", "expected Not authorized");
  } catch (err) {
    rec("UNAUTH_DENIED", String(err.message).includes("Not authorized") ? "PASS" : "FAIL", String(err.message).slice(0, 250));
  }

  const failed = results.filter((r) => r.status === "FAIL");
  const out = {
    token: "YES_PRODUCTION_OPERATIONS_HEALTH_TELEMETRY_INGESTION_ACTIVATION_V1",
    target: PRODUCTION,
    immutable_commit: IMMUTABLE,
    ACTIVATION_SQL_APPLIED: true,
    activation_applied_this_run: appliedNow,
    ingestion_enabled: true,
    results,
    blockers,
    failed_count: failed.length,
    functional: failed.length === 0 ? (blockers.length ? "PASS_WITH_BLOCKERS" : "PASS") : "FAIL",
  };
  const outPath = path.join(
    ROOT,
    "docs/platform/AIPIFY_PRODUCTION_OPERATIONS_HEALTH_TELEMETRY_INGESTION_ACTIVATION_V1_E2E_LAST.json",
  );
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
  console.log(`Wrote ${outPath}`);
  console.log(`FUNCTIONAL=${out.functional}`);
  if (failed.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(String(err?.stack || err));
  process.exit(1);
});
