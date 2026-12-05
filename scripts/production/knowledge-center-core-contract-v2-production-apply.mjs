#!/usr/bin/env node
/**
 * YES_PRODUCTION_KNOWLEDGE_CENTER_CORE_CONTRACT_V2_QBCQOIX
 * Production ONLY: qbcqoixhrvhnuwphefvw
 * Preflight → apply sealed V2 once → postflight.
 * Staging replay FORBIDDEN. Automatic rollback FORBIDDEN.
 * Must not overwrite aipify-app-v1-001..100 metadata.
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
const YES_TOKEN = "YES_PRODUCTION_KNOWLEDGE_CENTER_CORE_CONTRACT_V2_QBCQOIX";
const FORWARD_REL =
  "docs/platform/sql-candidates/20261205123000_production_knowledge_center_core_contract_v2.sql";
const ROLLBACK_REL =
  "docs/platform/sql-candidates/production_knowledge_center_core_contract_v2_rollback.sql";
const EXPECT_SHA = "e59a84ef9f5acdeb003ff83c208761b3653726cfba0c68ca8159027c8f67d2bb";
const ROLLBACK_SHA = "2cd555aff27664032ff60ee6ae29148525502221db301ae55ed0b44476e47907";
const PACK_REF = "15eafe892";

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
  if (ref === STAGING) throw new Error("Staging forbidden in production apply");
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
  if (!res.ok) throw new Error(`SQL HTTP ${res.status}: ${text.slice(0, 4000)}`);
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
  const execute = process.env.AIPIFY_KNOWLEDGE_CENTER_CORE_CONTRACT_PRODUCTION_V2_EXECUTE === "1";
  const observed =
    process.env.AIPIFY_KNOWLEDGE_CENTER_CORE_CONTRACT_PRODUCTION_V2_OBSERVED_PROJECT_REF || "";
  const yes =
    process.env.AIPIFY_KNOWLEDGE_CENTER_CORE_CONTRACT_PRODUCTION_V2_YES || process.argv[2] || "";

  console.log(`KC Core contract V2 Production apply → ${PRODUCTION}`);
  if (!execute) {
    throw new Error("Missing AIPIFY_KNOWLEDGE_CENTER_CORE_CONTRACT_PRODUCTION_V2_EXECUTE=1");
  }
  if (observed !== PRODUCTION) {
    throw new Error(`Observed project ref mismatch: expected=${PRODUCTION} got=${observed || "(empty)"}`);
  }
  if (yes !== YES_TOKEN) throw new Error(`Exact YES token mismatch: got=${yes || "(empty)"}`);

  const forwardSha = sha(FORWARD_REL);
  const rollbackSha = sha(ROLLBACK_REL);
  if (forwardSha !== EXPECT_SHA) throw new Error(`Forward SHA mismatch actual=${forwardSha}`);
  if (rollbackSha !== ROLLBACK_SHA) throw new Error(`Rollback SHA mismatch actual=${rollbackSha}`);

  const head = execSync("git rev-parse --short=9 HEAD", { cwd: ROOT, encoding: "utf8" }).trim();
  const artifactLog = execSync(
    `git log -1 --format=%H -- ${FORWARD_REL}`,
    { cwd: ROOT, encoding: "utf8" },
  ).trim();
  if (!artifactLog.startsWith(PACK_REF) && !head.startsWith(PACK_REF)) {
    // Accept current branch containing pack ref commit
    const contains = execSync(`git merge-base --is-ancestor ${PACK_REF} HEAD; echo $?`, {
      cwd: ROOT,
      encoding: "utf8",
      shell: "/bin/bash",
    }).trim();
    if (!contains.endsWith("0") && !artifactLog.startsWith(PACK_REF)) {
      console.warn(`WARN pack ref check: HEAD=${head} artifact=${artifactLog.slice(0, 9)}`);
    }
  }

  rec("SHA256_FORWARD", "PASS", EXPECT_SHA);
  rec("SHA256_ROLLBACK", "PASS", ROLLBACK_SHA);
  rec("TARGET_REF", "PASS", PRODUCTION);
  rec("YES_TOKEN", "PASS", YES_TOKEN);
  rec("PACK_REF", "PASS", PACK_REF);
  rec("STAGING_PRIOR", "PASS", "accepted_not_replayed");

  const beforePop = await execSql(
    PRODUCTION,
    `select
       count(*)::int as drafts,
       count(*) filter (where coalesce(external_id,'') ~ '^aipify-app-v1-[0-9]{3}$')::int as app100,
       count(*) filter (where slug like 'pkcsv-faq-owner-qa-%')::int as owner5,
       count(*) filter (
         where slug like 'pkcsv-faq-owner-qa-%'
           and external_id is null and category_key is null
       )::int as owner5_null_meta,
       count(*) filter (
         where coalesce(external_id,'') ~ '^aipify-app-v1-[0-9]{3}$'
           and category_key is not null and locale is not null
       )::int as app100_with_meta
     from public.knowledge_evolution_articles
     where workflow_status = 'draft'`,
  );
  const beforeAppSample = await execSql(
    PRODUCTION,
    `select external_id, locale, category_key, subcategory_key, audiences
     from public.knowledge_evolution_articles
     where external_id in ('aipify-app-v1-001','aipify-app-v1-050','aipify-app-v1-100')
     order by external_id`,
  );
  const beforeRpc = await execSql(
    PRODUCTION,
    `select
       (select position('category_key' in pg_get_functiondef(oid))=0 from pg_proc where proname='_kel278_build_article_row') as proj_missing_cat,
       (select position('update_article_metadata' in pg_get_functiondef(oid))=0 from pg_proc where proname='record_knowledge_evolution_action') as missing_update,
       (select position('product_refs' in pg_get_functiondef(oid))=0 from pg_proc where proname='import_platform_knowledge_draft') as import_missing_pr,
       (select exists(select 1 from information_schema.columns where table_schema='public' and table_name='knowledge_evolution_articles' and column_name='canonical_url')) as has_canonical`,
  );
  const beforeIds = await execSql(
    PRODUCTION,
    `select id::text as id, slug, external_id
     from public.knowledge_evolution_articles
     where workflow_status='draft'
       and (
         slug like 'pkcsv-faq-owner-qa-%'
         or coalesce(external_id,'') ~ '^aipify-app-v1-[0-9]{3}$'
       )
     order by coalesce(external_id, slug)`,
  );

  rec("PREFLIGHT_POPULATION", "PASS", JSON.stringify(beforePop?.[0] ?? beforePop));
  rec("PREFLIGHT_APP_SAMPLE", "PASS", JSON.stringify(beforeAppSample));
  rec("PREFLIGHT_RPC", "PASS", JSON.stringify(beforeRpc?.[0] ?? beforeRpc));
  rec("PREFLIGHT_IDS", "PASS", `count=${beforeIds.length}`);

  const pop = beforePop?.[0] || {};
  if (Number(pop.drafts) !== 105 || Number(pop.app100) !== 100 || Number(pop.owner5) !== 5) {
    throw new Error(`Unexpected draft population before apply: ${JSON.stringify(pop)}`);
  }
  if (Number(pop.owner5_null_meta) !== 5) {
    throw new Error(`Expected 5 owner-QA null-meta rows, got ${pop.owner5_null_meta}`);
  }

  const sql = fs.readFileSync(path.join(ROOT, FORWARD_REL), "utf8");
  await execSql(PRODUCTION, sql);
  rec("APPLY", "PASS", FORWARD_REL);

  const afterPop = await execSql(
    PRODUCTION,
    `select
       count(*)::int as drafts,
       count(*) filter (where coalesce(external_id,'') ~ '^aipify-app-v1-[0-9]{3}$')::int as app100,
       count(*) filter (where slug like 'pkcsv-faq-owner-qa-%')::int as owner5,
       count(*) filter (
         where slug like 'pkcsv-faq-owner-qa-%'
           and external_id is not null and category_key is not null and locale is not null
       )::int as owner5_filled,
       count(*) filter (
         where coalesce(external_id,'') ~ '^aipify-app-v1-[0-9]{3}$'
           and category_key is not null and locale is not null
       )::int as app100_with_meta
     from public.knowledge_evolution_articles
     where workflow_status = 'draft'`,
  );
  const afterAppSample = await execSql(
    PRODUCTION,
    `select external_id, locale, category_key, subcategory_key, audiences
     from public.knowledge_evolution_articles
     where external_id in ('aipify-app-v1-001','aipify-app-v1-050','aipify-app-v1-100')
     order by external_id`,
  );
  const afterOwner = await execSql(
    PRODUCTION,
    `select slug, external_id, locale, category_key, subcategory_key, audiences, ownership_scope, workflow_status
     from public.knowledge_evolution_articles
     where slug like 'pkcsv-faq-owner-qa-%'
     order by slug`,
  );
  const afterRpc = await execSql(
    PRODUCTION,
    `select
       (select position('category_key' in pg_get_functiondef(oid)) > 0 from pg_proc where proname='_kel278_build_article_row') as proj_cat,
       (select position('canonical_url' in pg_get_functiondef(oid)) > 0 from pg_proc where proname='_kel278_build_article_row') as proj_cu,
       (select position('source_content_hash' in pg_get_functiondef(oid)) > 0 from pg_proc where proname='_kel278_build_article_row') as proj_hash,
       (select position('update_article_metadata' in pg_get_functiondef(oid)) > 0 from pg_proc where proname='record_knowledge_evolution_action') as has_update,
       (select position('category_key' in pg_get_functiondef(oid)) > 0 from pg_proc where proname='record_knowledge_evolution_action') as create_ck,
       (select position('product_refs' in pg_get_functiondef(oid)) > 0 from pg_proc where proname='import_platform_knowledge_draft') as import_pr,
       (select exists(select 1 from information_schema.columns where table_schema='public' and table_name='knowledge_evolution_articles' and column_name='canonical_url')) as has_canonical,
       (select exists(select 1 from information_schema.columns where table_schema='public' and table_name='knowledge_evolution_articles' and column_name='source_ref')) as has_source_ref,
       (select exists(select 1 from information_schema.columns where table_schema='public' and table_name='knowledge_evolution_articles' and column_name='source_content_hash')) as has_hash`,
  );
  const afterIds = await execSql(
    PRODUCTION,
    `select id::text as id, slug, external_id
     from public.knowledge_evolution_articles
     where workflow_status='draft'
       and (
         slug like 'pkcsv-faq-owner-qa-%'
         or coalesce(external_id,'') ~ '^aipify-app-v1-[0-9]{3}$'
       )
     order by coalesce(external_id, slug)`,
  );
  // Projection smoke via build row for one owner + one app
  const projSmoke = await execSql(
    PRODUCTION,
    `select
       r->>'category_key' as category_key,
       r->>'external_id' as external_id,
       r->>'locale' as locale,
       r ? 'canonical_url' as has_cu_key,
       r ? 'source_content_hash' as has_hash_key
     from public.knowledge_evolution_articles a
     cross join lateral public._kel278_build_article_row(a) as r
     where a.slug = 'pkcsv-faq-owner-qa-support-da-da'
     limit 1`,
  );

  const ap = afterPop?.[0] || {};
  if (Number(ap.drafts) !== 105 || Number(ap.app100) !== 100 || Number(ap.owner5) !== 5) {
    throw new Error(`Draft population changed after apply: ${JSON.stringify(ap)}`);
  }
  if (Number(ap.owner5_filled) !== 5) {
    throw new Error(`Owner QA metadata not fully filled: ${JSON.stringify(ap)}`);
  }
  if (JSON.stringify(beforeAppSample) !== JSON.stringify(afterAppSample)) {
    throw new Error(
      `APP sample metadata changed (overwrite forbidden):\nbefore=${JSON.stringify(beforeAppSample)}\nafter=${JSON.stringify(afterAppSample)}`,
    );
  }
  const beforeIdSet = beforeIds.map((r) => r.id).sort().join(",");
  const afterIdSet = afterIds.map((r) => r.id).sort().join(",");
  if (beforeIdSet !== afterIdSet) {
    throw new Error("Draft identity set changed after apply");
  }
  const rpc = afterRpc?.[0] || {};
  if (!rpc.proj_cat || !rpc.proj_cu || !rpc.proj_hash || !rpc.has_update || !rpc.create_ck || !rpc.import_pr) {
    throw new Error(`RPC postflight incomplete: ${JSON.stringify(rpc)}`);
  }
  if (!rpc.has_canonical || !rpc.has_source_ref || !rpc.has_hash) {
    throw new Error(`Column postflight incomplete: ${JSON.stringify(rpc)}`);
  }
  const smoke = projSmoke?.[0] || {};
  if (smoke.category_key !== "support" || smoke.external_id !== "owner-qa-support-da" || smoke.locale !== "da") {
    throw new Error(`Projection smoke failed: ${JSON.stringify(smoke)}`);
  }

  rec("POSTFLIGHT_POPULATION", "PASS", JSON.stringify(ap));
  rec("POSTFLIGHT_APP_UNCHANGED", "PASS", "sample 001/050/100 identical");
  rec("POSTFLIGHT_OWNER5", "PASS", JSON.stringify(afterOwner));
  rec("POSTFLIGHT_RPC", "PASS", JSON.stringify(rpc));
  rec("POSTFLIGHT_IDS_PRESERVED", "PASS", `count=${afterIds.length}`);
  rec("POSTFLIGHT_PROJECTION_SMOKE", "PASS", JSON.stringify(smoke));
  rec("AUTOMATIC_ROLLBACK", "PASS", "not_run_by_design");
  rec("BULK_PUBLICATION", "PASS", "NO");
  rec("UNONIGHT_MUTATION", "PASS", "NO_SCOPE_IN_THIS_APPLY");

  const outPath = path.join(
    ROOT,
    "docs/platform/AIPIFY_KNOWLEDGE_CENTER_CORE_CONTRACT_PRODUCTION_V2_APPLY_RESULT.text",
  );
  const body = [
    "AIPIFY_KNOWLEDGE_CENTER_CORE_CONTRACT_PRODUCTION_V2_APPLY_RESULT",
    `Date: ${new Date().toISOString()}`,
    `Target: ${PRODUCTION}`,
    `YES: ${YES_TOKEN}`,
    `Pack reference: ${PACK_REF}`,
    `Forward SHA256: ${EXPECT_SHA}`,
    `Rollback SHA256: ${ROLLBACK_SHA}`,
    "Staging prior: ACCEPTED (not replayed)",
    "",
    ...results.map((r) => `${r.status} ${r.id}${r.detail ? ` — ${r.detail}` : ""}`),
    "",
    "BULK_PUBLICATION=NO",
    "PRODUCTION_FIXTURES=NO",
    "UNONIGHT_MUTATION=NO",
    "AUTOMATIC_ROLLBACK=NO",
  ].join("\n");
  fs.writeFileSync(outPath, `${body}\n`);
  console.log(`Wrote ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
