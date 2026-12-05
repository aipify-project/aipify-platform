/**
 * Apply sealed CIC V1 Phase B Staging schema.
 * target=auedugihkduoaikfusqe ONLY · production FORBIDDEN
 *
 * Usage:
 *   CIC_V1_PHASE_B_STAGING_SCHEMA_YES=1 node scripts/staging/cic-v1-phase-b-staging-schema-apply.mjs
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

const SCHEMA_REL =
  "docs/platform/candidates/AIPIFY_COMMERCE_INTEGRATION_CENTER_V1_PHASE_B_STAGING_SCHEMA.sql";
const SCHEMA_SHA =
  "1a730f3f5b0fe5c8292cd05ac0954f1bcd8a3f0ba2f6183652b69b24b7ef3024";
const ROLLBACK_REL =
  "docs/platform/candidates/AIPIFY_COMMERCE_INTEGRATION_CENTER_V1_PHASE_B_STAGING_SCHEMA_ROLLBACK.sql";
const ROLLBACK_SHA =
  "61f6dfbf258fa729d968a18f5f67d34ade8edffe413c99abd8c0ad65991f9663";
const ARTIFACT_COMMIT = "413a7f8e6789748620361f7a946950de7e45eb63";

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
  if (process.env.CIC_V1_PHASE_B_STAGING_SCHEMA_YES !== "1") {
    throw new Error("missing CIC_V1_PHASE_B_STAGING_SCHEMA_YES=1");
  }
  if (STAGING === PRODUCTION) throw new Error("staging/production collision");

  const sSha = sha(SCHEMA_REL);
  const rSha = sha(ROLLBACK_REL);
  if (sSha !== SCHEMA_SHA) throw new Error(`schema SHA mismatch got=${sSha}`);
  if (rSha !== ROLLBACK_SHA) throw new Error(`rollback SHA mismatch got=${rSha}`);

  try {
    execSync(`git cat-file -e ${ARTIFACT_COMMIT}^{commit}`, { cwd: ROOT, stdio: "ignore" });
  } catch {
    throw new Error(`artifact commit missing: ${ARTIFACT_COMMIT}`);
  }

  console.log(`PF_IDENTITY PASS ref=${STAGING}`);
  console.log(`PF_SHA PASS schema=${sSha}`);
  console.log(`PF_SHA PASS rollback=${rSha}`);
  console.log(`PF_COMMIT PASS ${ARTIFACT_COMMIT}`);

  const pre = await execSql(
    STAGING,
    `
    select c.relname as table_name,
           c.relrowsecurity as rls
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
  console.log("PREFLIGHT_TABLES", JSON.stringify(pre));

  const sql = fs.readFileSync(path.join(ROOT, SCHEMA_REL), "utf8");
  console.log(`APPLY start bytes=${sql.length}`);
  await execSql(STAGING, sql);
  console.log("APPLY PASS");

  const post = await execSql(
    STAGING,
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
  console.log("POSTFLIGHT_TABLES", JSON.stringify(post));

  const counts = await execSql(
    STAGING,
    `
    select
      (select count(*)::int from public.commerce_integration_connections) as connections,
      (select count(*)::int from public.commerce_integration_events) as events,
      (select count(*)::int from public.commerce_integration_products) as products;
  `,
  );
  console.log("POSTFLIGHT_COUNTS", JSON.stringify(counts));

  const rows = Array.isArray(post) ? post : [];
  if (rows.length !== 3) throw new Error(`expected 3 tables, got ${rows.length}`);
  for (const row of rows) {
    if (!row.rls) throw new Error(`RLS not enabled on ${row.table_name}`);
    if (Number(row.anon_auth_privs) > 0) {
      throw new Error(`anon/authenticated privileges remain on ${row.table_name}`);
    }
  }

  console.log("POSTFLIGHT PASS");
  console.log("OVERALL_COMPLETE=true");
}

main().catch((err) => {
  console.error("FAIL", err.message || err);
  process.exit(1);
});
