/**
 * Apply supplemental Production anon EXECUTE revoke for CIC Phase B RPC.
 * Outside sealed schema/RPC YES scope. target=qbcqoixhrvhnuwphefvw ONLY.
 *
 * Usage:
 *   CIC_V1_PHASE_B_PRODUCTION_ANON_REVOKE_YES=1 node scripts/production/cic-v1-phase-b-production-anon-revoke-apply.mjs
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

const REL =
  "docs/platform/candidates/AIPIFY_COMMERCE_INTEGRATION_CENTER_V1_PHASE_B_PRODUCTION_ANON_EXECUTE_REVOKE.sql";
const SHA =
  "9256593d63055c42480af0506f1861fb67614ad7794303a08bcb463bcb2674f9";
const RB_REL =
  "docs/platform/candidates/AIPIFY_COMMERCE_INTEGRATION_CENTER_V1_PHASE_B_PRODUCTION_ANON_EXECUTE_REVOKE_ROLLBACK.sql";
const RB_SHA =
  "8ad0200365ec6a42ba654afb3cc5ff6b552db60ec950f01335b855907fa60adb";

function sha(rel) {
  return createHash("sha256")
    .update(fs.readFileSync(path.join(ROOT, rel)))
    .digest("hex");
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

async function execSql(ref, query) {
  if (ref !== PRODUCTION) throw new Error(`refusing non-production ${ref}`);
  if (ref === STAGING) throw new Error("staging forbidden");
  const token = getToken();
  if (!token) throw new Error("missing SUPABASE_ACCESS_TOKEN");
  const res = await fetch(
    `https://api.supabase.com/v1/projects/${ref}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query }),
    },
  );
  const text = await res.text();
  if (!res.ok) throw new Error(`SQL HTTP ${res.status}: ${text.slice(0, 2500)}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function main() {
  if (process.env.CIC_V1_PHASE_B_PRODUCTION_ANON_REVOKE_YES !== "1") {
    throw new Error("missing CIC_V1_PHASE_B_PRODUCTION_ANON_REVOKE_YES=1");
  }

  const got = sha(REL);
  const rb = sha(RB_REL);
  if (got !== SHA) throw new Error(`SHA mismatch got=${got}`);
  if (rb !== RB_SHA) throw new Error(`rollback SHA mismatch got=${rb}`);
  console.log(`PF_IDENTITY PASS ref=${PRODUCTION}`);
  console.log(`PF_SHA PASS revoke=${got}`);
  console.log(`PF_SHA PASS rollback=${rb}`);

  const pre = await execSql(
    PRODUCTION,
    `
    select grantee, privilege_type
    from information_schema.routine_privileges
    where specific_schema = 'public'
      and routine_name = 'list_commerce_integration_connections';
  `,
  );
  console.log("PREFLIGHT_GRANTS", JSON.stringify(pre));

  const counts = await execSql(
    PRODUCTION,
    `
    select
      (select count(*)::int from public.commerce_integration_connections) as connections,
      (select count(*)::int from public.commerce_integration_events) as events,
      (select count(*)::int from public.commerce_integration_products) as products;
  `,
  );
  console.log("PREFLIGHT_COUNTS", JSON.stringify(counts));

  const sql = fs.readFileSync(path.join(ROOT, REL), "utf8");
  await execSql(PRODUCTION, sql);
  console.log("APPLY_REVOKE PASS");

  const grants = await execSql(
    PRODUCTION,
    `
    select grantee, privilege_type
    from information_schema.routine_privileges
    where specific_schema = 'public'
      and routine_name = 'list_commerce_integration_connections';
  `,
  );
  console.log("POSTFLIGHT_GRANTS", JSON.stringify(grants));
  const rows = Array.isArray(grants) ? grants : [];
  const anonExec = rows.some(
    (g) => String(g.grantee).toLowerCase() === "anon" && g.privilege_type === "EXECUTE",
  );
  const authExec = rows.some(
    (g) =>
      String(g.grantee).toLowerCase() === "authenticated" &&
      g.privilege_type === "EXECUTE",
  );
  const publicExec = rows.some(
    (g) => String(g.grantee).toLowerCase() === "public" && g.privilege_type === "EXECUTE",
  );
  if (anonExec) throw new Error("anon still has EXECUTE");
  if (!authExec) throw new Error("authenticated missing EXECUTE");
  if (publicExec) throw new Error("PUBLIC has EXECUTE");

  const postCounts = await execSql(
    PRODUCTION,
    `
    select
      (select count(*)::int from public.commerce_integration_connections) as connections,
      (select count(*)::int from public.commerce_integration_events) as events,
      (select count(*)::int from public.commerce_integration_products) as products;
  `,
  );
  console.log("POSTFLIGHT_COUNTS", JSON.stringify(postCounts));
  console.log("POSTFLIGHT PASS");
  console.log("OVERALL_COMPLETE=true");
}

main().catch((err) => {
  console.error("FAIL", err.message || err);
  process.exit(1);
});
