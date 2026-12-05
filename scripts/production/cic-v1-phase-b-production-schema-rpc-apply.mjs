/**
 * Apply sealed CIC V1 Phase B Production schema THEN RPC.
 * target=qbcqoixhrvhnuwphefvw ONLY · Staging FORBIDDEN here
 * No fixtures · No OAuth · Preserve existing data/permissions
 *
 * Usage:
 *   CIC_V1_PHASE_B_PRODUCTION_SCHEMA_RPC_YES=1 node scripts/production/cic-v1-phase-b-production-schema-rpc-apply.mjs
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

const SCHEMA_REL =
  "docs/platform/candidates/AIPIFY_COMMERCE_INTEGRATION_CENTER_V1_PHASE_B_STAGING_SCHEMA.sql";
const SCHEMA_SHA =
  "1a730f3f5b0fe5c8292cd05ac0954f1bcd8a3f0ba2f6183652b69b24b7ef3024";
const SCHEMA_RB_REL =
  "docs/platform/candidates/AIPIFY_COMMERCE_INTEGRATION_CENTER_V1_PHASE_B_STAGING_SCHEMA_ROLLBACK.sql";
const SCHEMA_RB_SHA =
  "61f6dfbf258fa729d968a18f5f67d34ade8edffe413c99abd8c0ad65991f9663";
const SCHEMA_COMMIT = "413a7f8e6789748620361f7a946950de7e45eb63";

const RPC_REL =
  "docs/platform/candidates/AIPIFY_COMMERCE_INTEGRATION_CENTER_V1_PHASE_B_STAGING_RPC.sql";
const RPC_SHA =
  "a03ff4d0f979f0f27aefab9797aba37e5f815edc49d6d76d81db46b8640feb8f";
const RPC_RB_REL =
  "docs/platform/candidates/AIPIFY_COMMERCE_INTEGRATION_CENTER_V1_PHASE_B_STAGING_RPC_ROLLBACK.sql";
const RPC_RB_SHA =
  "9790e5e76c3084400f1b3c11252ab9a7c270676931852a5f121cb81d13d1b394";
const RPC_COMMIT = "3092c9b97cbd04a9f28ec5ba23e7f8e441a8617a";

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
  if (ref === STAGING) throw new Error("staging forbidden in production apply");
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

function requireCommit(shaVal) {
  try {
    execSync(`git cat-file -e ${shaVal}^{commit}`, { cwd: ROOT, stdio: "ignore" });
  } catch {
    throw new Error(`artifact commit missing: ${shaVal}`);
  }
}

async function main() {
  if (process.env.CIC_V1_PHASE_B_PRODUCTION_SCHEMA_RPC_YES !== "1") {
    throw new Error("missing CIC_V1_PHASE_B_PRODUCTION_SCHEMA_RPC_YES=1");
  }
  if (PRODUCTION === STAGING) throw new Error("production/staging collision");

  const sSha = sha(SCHEMA_REL);
  const sRb = sha(SCHEMA_RB_REL);
  const rSha = sha(RPC_REL);
  const rRb = sha(RPC_RB_REL);
  if (sSha !== SCHEMA_SHA) throw new Error(`schema SHA mismatch got=${sSha}`);
  if (sRb !== SCHEMA_RB_SHA) throw new Error(`schema rollback SHA mismatch got=${sRb}`);
  if (rSha !== RPC_SHA) throw new Error(`rpc SHA mismatch got=${rSha}`);
  if (rRb !== RPC_RB_SHA) throw new Error(`rpc rollback SHA mismatch got=${rRb}`);
  requireCommit(SCHEMA_COMMIT);
  requireCommit(RPC_COMMIT);

  console.log(`PF_IDENTITY PASS ref=${PRODUCTION}`);
  console.log(`PF_SHA PASS schema=${sSha}`);
  console.log(`PF_SHA PASS schema_rollback=${sRb}`);
  console.log(`PF_SHA PASS rpc=${rSha}`);
  console.log(`PF_SHA PASS rpc_rollback=${rRb}`);
  console.log(`PF_COMMIT PASS schema=${SCHEMA_COMMIT}`);
  console.log(`PF_COMMIT PASS rpc=${RPC_COMMIT}`);

  const helper = await execSql(
    PRODUCTION,
    `
    select exists(
      select 1 from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = '_presence_tenant_for_auth'
    ) as ok;
  `,
  );
  const helperOk = Array.isArray(helper) ? helper[0]?.ok : helper?.ok;
  if (!helperOk) throw new Error("_presence_tenant_for_auth missing on Production");
  console.log("PF_HELPER PASS _presence_tenant_for_auth");

  const preTables = await execSql(
    PRODUCTION,
    `
    select c.relname as table_name, c.relrowsecurity as rls
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname in (
        'commerce_integration_connections',
        'commerce_integration_events',
        'commerce_integration_products'
      )
    order by 1;
  `,
  );
  console.log("PREFLIGHT_TABLES", JSON.stringify(preTables));

  const schemaSql = fs.readFileSync(path.join(ROOT, SCHEMA_REL), "utf8");
  console.log(`APPLY_SCHEMA start bytes=${schemaSql.length}`);
  await execSql(PRODUCTION, schemaSql);
  console.log("APPLY_SCHEMA PASS");

  const postTables = await execSql(
    PRODUCTION,
    `
    select c.relname as table_name,
           c.relrowsecurity as rls,
           (select count(*)::int from information_schema.table_privileges tp
             where tp.table_schema = 'public'
               and tp.table_name = c.relname
               and tp.grantee in ('anon', 'authenticated')) as anon_auth_privs
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname in (
        'commerce_integration_connections',
        'commerce_integration_events',
        'commerce_integration_products'
      )
    order by 1;
  `,
  );
  console.log("POSTFLIGHT_TABLES", JSON.stringify(postTables));
  const tableRows = Array.isArray(postTables) ? postTables : [];
  if (tableRows.length !== 3) throw new Error(`expected 3 tables, got ${tableRows.length}`);
  for (const row of tableRows) {
    if (!row.rls) throw new Error(`RLS not enabled on ${row.table_name}`);
    if (Number(row.anon_auth_privs) > 0) {
      throw new Error(`anon/authenticated privileges remain on ${row.table_name}`);
    }
  }

  const counts = await execSql(
    PRODUCTION,
    `
    select
      (select count(*)::int from public.commerce_integration_connections) as connections,
      (select count(*)::int from public.commerce_integration_events) as events,
      (select count(*)::int from public.commerce_integration_products) as products;
  `,
  );
  console.log("POSTFLIGHT_COUNTS", JSON.stringify(counts));

  const rpcSql = fs.readFileSync(path.join(ROOT, RPC_REL), "utf8");
  console.log(`APPLY_RPC start bytes=${rpcSql.length}`);
  await execSql(PRODUCTION, rpcSql);
  console.log("APPLY_RPC PASS");

  // Note: Supabase default privileges may leave anon EXECUTE.
  // Closing that gap requires supplemental YES
  // CIC_V1_PHASE_B_PRODUCTION_ANON_REVOKE_YES=1 (outside sealed RPC scope).

  const fn = await execSql(
    PRODUCTION,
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
  if (!Array.isArray(fn) || fn.length !== 1) throw new Error("function missing after RPC apply");
  if (!fn[0].security_definer) throw new Error("function not SECURITY DEFINER");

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
