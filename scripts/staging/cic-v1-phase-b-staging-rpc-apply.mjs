/**
 * Apply sealed CIC V1 Phase B Staging RPC.
 * target=auedugihkduoaikfusqe ONLY · production FORBIDDEN
 * Does NOT replay schema.
 *
 * Usage:
 *   CIC_V1_PHASE_B_STAGING_RPC_YES=1 node scripts/staging/cic-v1-phase-b-staging-rpc-apply.mjs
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

const RPC_REL =
  "docs/platform/candidates/AIPIFY_COMMERCE_INTEGRATION_CENTER_V1_PHASE_B_STAGING_RPC.sql";
const RPC_SHA =
  "a03ff4d0f979f0f27aefab9797aba37e5f815edc49d6d76d81db46b8640feb8f";
const ROLLBACK_REL =
  "docs/platform/candidates/AIPIFY_COMMERCE_INTEGRATION_CENTER_V1_PHASE_B_STAGING_RPC_ROLLBACK.sql";
const ROLLBACK_SHA =
  "9790e5e76c3084400f1b3c11252ab9a7c270676931852a5f121cb81d13d1b394";
const ARTIFACT_COMMIT = "3092c9b97cbd04a9f28ec5ba23e7f8e441a8617a";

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
  if (ref !== STAGING) throw new Error(`refusing non-staging ${ref}`);
  if (ref === PRODUCTION) throw new Error("production forbidden");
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
  if (process.env.CIC_V1_PHASE_B_STAGING_RPC_YES !== "1") {
    throw new Error("missing CIC_V1_PHASE_B_STAGING_RPC_YES=1");
  }
  if (STAGING === PRODUCTION) throw new Error("staging/production collision");

  const rSha = sha(RPC_REL);
  const rbSha = sha(ROLLBACK_REL);
  if (rSha !== RPC_SHA) throw new Error(`rpc SHA mismatch got=${rSha}`);
  if (rbSha !== ROLLBACK_SHA) throw new Error(`rollback SHA mismatch got=${rbSha}`);

  try {
    execSync(`git cat-file -e ${ARTIFACT_COMMIT}^{commit}`, { cwd: ROOT, stdio: "ignore" });
  } catch {
    throw new Error(`artifact commit missing: ${ARTIFACT_COMMIT}`);
  }

  console.log(`PF_IDENTITY PASS ref=${STAGING}`);
  console.log(`PF_SHA PASS rpc=${rSha}`);
  console.log(`PF_SHA PASS rollback=${rbSha}`);
  console.log(`PF_COMMIT PASS ${ARTIFACT_COMMIT}`);

  const tables = await execSql(
    STAGING,
    `
    select c.relname as table_name
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'commerce_integration_connections';
  `,
  );
  if (!Array.isArray(tables) || tables.length !== 1) {
    throw new Error("schema dependency missing: commerce_integration_connections");
  }
  console.log("PF_SCHEMA_DEP PASS commerce_integration_connections");

  const helper = await execSql(
    STAGING,
    `
    select exists(
      select 1 from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = '_presence_tenant_for_auth'
    ) as ok;
  `,
  );
  const helperOk = Array.isArray(helper) ? helper[0]?.ok : helper?.ok;
  if (!helperOk) throw new Error("_presence_tenant_for_auth missing");
  console.log("PF_HELPER PASS _presence_tenant_for_auth");

  const sql = fs.readFileSync(path.join(ROOT, RPC_REL), "utf8");
  console.log(`APPLY start bytes=${sql.length}`);
  await execSql(STAGING, sql);
  console.log("APPLY PASS");

  const fn = await execSql(
    STAGING,
    `
    select p.proname,
           pg_get_function_identity_arguments(p.oid) as args,
           p.prosecdef as security_definer
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'list_commerce_integration_connections';
  `,
  );
  console.log("POSTFLIGHT_FN", JSON.stringify(fn));
  if (!Array.isArray(fn) || fn.length !== 1) {
    throw new Error("function missing after apply");
  }
  if (!fn[0].security_definer) throw new Error("function not SECURITY DEFINER");

  const grants = await execSql(
    STAGING,
    `
    select grantee, privilege_type
    from information_schema.routine_privileges
    where specific_schema = 'public'
      and routine_name = 'list_commerce_integration_connections';
  `,
  );
  console.log("POSTFLIGHT_GRANTS", JSON.stringify(grants));
  const grantRows = Array.isArray(grants) ? grants : [];
  const publicExec = grantRows.some(
    (g) => String(g.grantee).toLowerCase() === "public" && g.privilege_type === "EXECUTE",
  );
  const anonExec = grantRows.some(
    (g) => String(g.grantee).toLowerCase() === "anon" && g.privilege_type === "EXECUTE",
  );
  const authExec = grantRows.some(
    (g) =>
      String(g.grantee).toLowerCase() === "authenticated" &&
      g.privilege_type === "EXECUTE",
  );
  if (publicExec) throw new Error("PUBLIC still has EXECUTE");
  if (anonExec) throw new Error("anon has EXECUTE");
  if (!authExec) throw new Error("authenticated missing EXECUTE");

  console.log("POSTFLIGHT PASS");
  console.log("OVERALL_COMPLETE=true");
}

main().catch((err) => {
  console.error("FAIL", err.message || err);
  process.exit(1);
});
