#!/usr/bin/env node
/**
 * YES_STAGING_KNOWLEDGE_CENTER_CORE_CONTRACT_REMAINING_V1_AUEDUGIH
 * Staging ONLY: auedugihkduoaikfusqe
 * Preflight → apply sealed remaining Core contract → postflight.
 * Does NOT replay prior projection YES. Production FORBIDDEN. No automatic rollback.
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
const YES_TOKEN = "YES_STAGING_KNOWLEDGE_CENTER_CORE_CONTRACT_REMAINING_V1_AUEDUGIH";
const FORWARD_REL =
  "docs/platform/sql-candidates/20261205120000_staging_knowledge_center_core_contract_remaining_v1.sql";
const ROLLBACK_REL =
  "docs/platform/sql-candidates/staging_knowledge_center_core_contract_remaining_rollback_v1.sql";
const EXPECT_SHA = "0117e4cf61eb35286404d0e0879339dccd722bba73a732476a5462e60aab1aac";
const ROLLBACK_SHA = "85c23bc8a647f97f14c48ca49cfc473e59bdcacc5e531a100ec86622c4730c60";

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
  if (!res.ok) throw new Error(`SQL HTTP ${res.status}: ${text.slice(0, 3000)}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

const results = [];
function rec(id, status, detail = "") {
  results.push({ id, status, detail });
  console.log(`${status} ${id}${detail ? ` — ${detail}` : ""}`);
}

async function main() {
  const execute = process.env.AIPIFY_KNOWLEDGE_CENTER_CORE_CONTRACT_REMAINING_STAGING_EXECUTE === "1";
  const observed =
    process.env.AIPIFY_KNOWLEDGE_CENTER_CORE_CONTRACT_REMAINING_STAGING_OBSERVED_PROJECT_REF || "";
  const yes =
    process.env.AIPIFY_KNOWLEDGE_CENTER_CORE_CONTRACT_REMAINING_STAGING_YES ||
    process.argv[2] ||
    "";

  console.log(`KC Core contract remaining Staging apply → ${STAGING}`);
  if (!execute) {
    throw new Error("Missing AIPIFY_KNOWLEDGE_CENTER_CORE_CONTRACT_REMAINING_STAGING_EXECUTE=1");
  }
  if (observed !== STAGING) {
    throw new Error(`Observed project ref mismatch: expected=${STAGING} got=${observed || "(empty)"}`);
  }
  if (yes !== YES_TOKEN) throw new Error(`Exact YES token mismatch: got=${yes || "(empty)"}`);

  const forwardSha = sha(FORWARD_REL);
  const rollbackSha = sha(ROLLBACK_REL);
  if (forwardSha !== EXPECT_SHA) throw new Error(`Forward SHA mismatch actual=${forwardSha}`);
  if (rollbackSha !== ROLLBACK_SHA) throw new Error(`Rollback SHA mismatch actual=${rollbackSha}`);
  rec("SHA256_FORWARD", "PASS", EXPECT_SHA);
  rec("SHA256_ROLLBACK", "PASS", ROLLBACK_SHA);
  rec("TARGET_REF", "PASS", STAGING);
  rec("YES_TOKEN", "PASS", YES_TOKEN);
  rec("PRIOR_PROJECTION", "PASS", "accepted_not_replayed");

  const beforeCols = await execSql(
    STAGING,
    `select
       exists(select 1 from information_schema.columns where table_schema='public' and table_name='knowledge_evolution_articles' and column_name='canonical_url') as has_canonical,
       exists(select 1 from information_schema.columns where table_schema='public' and table_name='knowledge_evolution_articles' and column_name='source_ref') as has_source_ref,
       exists(select 1 from information_schema.columns where table_schema='public' and table_name='knowledge_evolution_articles' and column_name='source_content_hash') as has_hash`,
  );
  const beforeCreate = await execSql(
    STAGING,
    `select position('category_key' in pg_get_functiondef(oid)) as create_ck,
            position('update_article_metadata' in pg_get_functiondef(oid)) as has_update
     from pg_proc where proname = 'record_knowledge_evolution_action'`,
  );
  const beforeImport = await execSql(
    STAGING,
    `select position('product_refs' in pg_get_functiondef(oid)) as import_pr,
            position('canonical_url' in pg_get_functiondef(oid)) as import_cu
     from pg_proc where proname = 'import_platform_knowledge_draft'`,
  );
  const beforeProj = await execSql(
    STAGING,
    `select position('canonical_url' in pg_get_functiondef(oid)) as proj_cu,
            position('category_key' in pg_get_functiondef(oid)) as proj_cat
     from pg_proc where proname = '_kel278_build_article_row'`,
  );
  const pubBefore = await execSql(
    STAGING,
    `select count(*)::int as faq_count from public.knowledge_evolution_articles where workflow_status = 'published'`,
  );
  rec("PREFLIGHT_COLS", "PASS", JSON.stringify(beforeCols?.[0] ?? beforeCols));
  rec("PREFLIGHT_CREATE", "PASS", JSON.stringify(beforeCreate?.[0] ?? beforeCreate));
  rec("PREFLIGHT_IMPORT", "PASS", JSON.stringify(beforeImport?.[0] ?? beforeImport));
  rec("PREFLIGHT_PROJECTION", "PASS", JSON.stringify(beforeProj?.[0] ?? beforeProj));
  rec("PREFLIGHT_PUBLISHED", "PASS", JSON.stringify(pubBefore?.[0] ?? pubBefore));

  const sql = fs.readFileSync(path.join(ROOT, FORWARD_REL), "utf8");
  await execSql(STAGING, sql);
  rec("APPLY", "PASS", FORWARD_REL);

  const afterCols = await execSql(
    STAGING,
    `select
       exists(select 1 from information_schema.columns where table_schema='public' and table_name='knowledge_evolution_articles' and column_name='canonical_url') as has_canonical,
       exists(select 1 from information_schema.columns where table_schema='public' and table_name='knowledge_evolution_articles' and column_name='source_ref') as has_source_ref,
       exists(select 1 from information_schema.columns where table_schema='public' and table_name='knowledge_evolution_articles' and column_name='source_content_hash') as has_hash`,
  );
  const afterCreate = await execSql(
    STAGING,
    `select position('category_key' in pg_get_functiondef(oid)) > 0 as create_ck,
            position('update_article_metadata' in pg_get_functiondef(oid)) > 0 as has_update
     from pg_proc where proname = 'record_knowledge_evolution_action'`,
  );
  const afterImport = await execSql(
    STAGING,
    `select position('product_refs' in pg_get_functiondef(oid)) > 0 as import_pr,
            position('canonical_url' in pg_get_functiondef(oid)) > 0 as import_cu
     from pg_proc where proname = 'import_platform_knowledge_draft'`,
  );
  const afterProj = await execSql(
    STAGING,
    `select position('canonical_url' in pg_get_functiondef(oid)) > 0 as proj_cu,
            position('source_content_hash' in pg_get_functiondef(oid)) > 0 as proj_hash,
            position('category_key' in pg_get_functiondef(oid)) > 0 as proj_cat
     from pg_proc where proname = '_kel278_build_article_row'`,
  );
  const pubAfter = await execSql(
    STAGING,
    `select count(*)::int as faq_count from public.knowledge_evolution_articles where workflow_status = 'published'`,
  );

  const c = afterCols?.[0] || {};
  const cr = afterCreate?.[0] || {};
  const im = afterImport?.[0] || {};
  const pr = afterProj?.[0] || {};
  if (!c.has_canonical || !c.has_source_ref || !c.has_hash) {
    throw new Error(`POSTFLIGHT columns incomplete: ${JSON.stringify(c)}`);
  }
  if (!cr.create_ck || !cr.has_update) {
    throw new Error(`POSTFLIGHT create/update incomplete: ${JSON.stringify(cr)}`);
  }
  if (!im.import_pr || !im.import_cu) {
    throw new Error(`POSTFLIGHT import incomplete: ${JSON.stringify(im)}`);
  }
  if (!pr.proj_cu || !pr.proj_hash || !pr.proj_cat) {
    throw new Error(`POSTFLIGHT projection incomplete: ${JSON.stringify(pr)}`);
  }
  const beforeCount = Number(pubBefore?.[0]?.faq_count ?? -1);
  const afterCount = Number(pubAfter?.[0]?.faq_count ?? -2);
  if (beforeCount !== afterCount) {
    throw new Error(`Published count changed ${beforeCount} → ${afterCount}`);
  }

  rec("POSTFLIGHT_COLS", "PASS", JSON.stringify(c));
  rec("POSTFLIGHT_CREATE", "PASS", JSON.stringify(cr));
  rec("POSTFLIGHT_IMPORT", "PASS", JSON.stringify(im));
  rec("POSTFLIGHT_PROJECTION", "PASS", JSON.stringify(pr));
  rec("POSTFLIGHT_PUBLISHED", "PASS", String(afterCount));
  rec("AUTOMATIC_ROLLBACK", "PASS", "not_run_by_design");

  const outPath = path.join(
    ROOT,
    "docs/platform/AIPIFY_KNOWLEDGE_CENTER_CORE_CONTRACT_REMAINING_STAGING_APPLY_RESULT.text",
  );
  const body = [
    "AIPIFY_KNOWLEDGE_CENTER_CORE_CONTRACT_REMAINING_STAGING_APPLY_RESULT",
    `Date: ${new Date().toISOString()}`,
    `Target: ${STAGING}`,
    `YES: ${YES_TOKEN}`,
    `Immutable commit (artifact): d45585206 (verify with git log on apply file)`,
    `Forward SHA256: ${EXPECT_SHA}`,
    `Rollback SHA256: ${ROLLBACK_SHA}`,
    "Prior projection: ACCEPTED (not replayed)",
    "",
    ...results.map((r) => `${r.status} ${r.id}${r.detail ? ` — ${r.detail}` : ""}`),
    "",
    "PRODUCTION_SQL=NO",
    "AUTOMATIC_ROLLBACK=NO",
  ].join("\n");
  fs.writeFileSync(outPath, `${body}\n`);
  console.log(`Wrote ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
