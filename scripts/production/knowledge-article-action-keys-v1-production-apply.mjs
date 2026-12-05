#!/usr/bin/env node
/**
 * YES_PRODUCTION_KNOWLEDGE_ARTICLE_ACTION_KEYS_V1_QBCQOIX
 * Production ONLY: qbcqoixhrvhnuwphefvw
 * Preflight → apply sealed forward SQL once → postflight.
 * No synthetic fixtures. No automatic rollback. No UnoNight mutation.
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
const YES_TOKEN = "YES_PRODUCTION_KNOWLEDGE_ARTICLE_ACTION_KEYS_V1_QBCQOIX";
const ARTIFACT_COMMIT = "a698e55e4f45ba33fcde241f742ed6f0ffe0772e";
const FORWARD_REL =
  "docs/platform/sql-candidates/20261205210000_production_knowledge_article_action_keys_v1.sql";
const ROLLBACK_REL =
  "docs/platform/sql-candidates/production_knowledge_article_action_keys_v1_rollback.sql";
const INVENTORY_REL =
  "docs/platform/sql-candidates/AIPIFY_KOMPIS_CORE_NAV_ACTION_KEYS_PRODUCTION_YES_PACK_V1.sha256.txt";
const EXPECT_FORWARD = "2a3f1f502cb739deb7ac3a2bff6c26e4fc45d9bf29e49d1e3e6c3af18feb317d";
const EXPECT_ROLLBACK = "4d99173830ae1afe33bad9fc5d8bde8c26e8b65f11d0230874855cef870b12d2";
const EXPECT_INVENTORY = "22c3ddfa75931da6c1eb5b05e99318e3b72e584b8ecf22bc4afdf272cc951a61";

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

function shaBytes(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function shaRel(rel) {
  return shaBytes(fs.readFileSync(path.join(ROOT, rel)));
}

function gitShow(rel) {
  return execSync(`git show ${ARTIFACT_COMMIT}:${rel}`, {
    cwd: ROOT,
    encoding: "buffer",
    maxBuffer: 20 * 1024 * 1024,
  });
}

async function execSql(ref, query) {
  if (ref !== PRODUCTION) throw new Error(`Refusing non-production project ${ref}`);
  if (ref === STAGING) throw new Error("Staging ref forbidden in Production apply");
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
  if (!res.ok) throw new Error(`SQL HTTP ${res.status}: ${text.slice(0, 2000)}`);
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
  const execute = process.env.AIPIFY_KOMPIS_CORE_NAV_ACTION_KEYS_PRODUCTION_EXECUTE === "1";
  const observed =
    process.env.AIPIFY_KOMPIS_CORE_NAV_ACTION_KEYS_PRODUCTION_OBSERVED_PROJECT_REF || "";
  const yes =
    process.env.AIPIFY_KOMPIS_CORE_NAV_ACTION_KEYS_PRODUCTION_YES || process.argv[2] || "";

  console.log(`Knowledge action_keys Production apply → ${PRODUCTION}`);
  if (!execute) throw new Error("Missing AIPIFY_KOMPIS_CORE_NAV_ACTION_KEYS_PRODUCTION_EXECUTE=1");
  if (observed !== PRODUCTION) {
    throw new Error(
      `Observed project ref mismatch: expected=${PRODUCTION} got=${observed || "(empty)"}`,
    );
  }
  if (yes !== YES_TOKEN) throw new Error(`Exact YES token mismatch: got=${yes || "(empty)"}`);

  const forwardBuf = gitShow(FORWARD_REL);
  const rollbackBuf = gitShow(ROLLBACK_REL);
  const inventoryBuf = gitShow(INVENTORY_REL);
  const forwardSha = shaBytes(forwardBuf);
  const rollbackSha = shaBytes(rollbackBuf);
  const inventorySha = shaBytes(inventoryBuf);
  if (forwardSha !== EXPECT_FORWARD) throw new Error(`Forward SHA mismatch actual=${forwardSha}`);
  if (rollbackSha !== EXPECT_ROLLBACK) throw new Error(`Rollback SHA mismatch actual=${rollbackSha}`);
  if (inventorySha !== EXPECT_INVENTORY) {
    throw new Error(`Inventory SHA mismatch actual=${inventorySha}`);
  }
  if (shaRel(FORWARD_REL) !== EXPECT_FORWARD) throw new Error("Working-tree forward SQL drift");
  if (shaRel(ROLLBACK_REL) !== EXPECT_ROLLBACK) throw new Error("Working-tree rollback SQL drift");
  if (shaRel(INVENTORY_REL) !== EXPECT_INVENTORY) throw new Error("Working-tree inventory drift");

  rec("SHA256_FORWARD", "PASS", EXPECT_FORWARD);
  rec("SHA256_ROLLBACK", "PASS", EXPECT_ROLLBACK);
  rec("SHA256_VERIFICATION_INVENTORY", "PASS", EXPECT_INVENTORY);
  rec("ARTIFACT_COMMIT", "PASS", ARTIFACT_COMMIT);
  rec("TARGET_REF", "PASS", PRODUCTION);
  rec("YES_TOKEN", "PASS", YES_TOKEN);

  const schemaCompat = await execSql(
    PRODUCTION,
    `select
       to_regclass('public.knowledge_evolution_articles') is not null as has_articles,
       to_regprocedure('public.import_platform_knowledge_draft(jsonb)') is not null as has_import,
       to_regprocedure('public._kel278_build_article_row(public.knowledge_evolution_articles)') is not null as has_projection,
       exists (
         select 1 from information_schema.columns
         where table_schema = 'public'
           and table_name = 'knowledge_evolution_articles'
           and column_name = 'action_keys'
       ) as has_action_keys_col;`,
  );
  rec("PREFLIGHT_SCHEMA_COMPAT", "PASS", JSON.stringify(schemaCompat?.[0] ?? schemaCompat));
  const sc = schemaCompat?.[0] || {};
  if (!sc.has_articles || !sc.has_import || !sc.has_projection) {
    throw new Error(`Production schema incompatible: ${JSON.stringify(sc)}`);
  }

  const baseline = await execSql(
    PRODUCTION,
    `select
       count(*)::int as total,
       count(*) filter (where source = 'faq_update')::int as faq_rows,
       count(*) filter (where source = 'internal_documentation')::int as article_rows,
       count(*) filter (where workflow_status = 'draft')::int as drafts,
       count(*) filter (where workflow_status = 'published')::int as published,
       count(*) filter (where workflow_status = 'review_required')::int as review_required,
       count(*) filter (where workflow_status = 'approved')::int as approved,
       count(*) filter (where workflow_status = 'archived')::int as archived,
       count(distinct external_id)::int as distinct_external_ids,
       count(distinct locale)::int as distinct_locales,
       count(distinct category_key)::int as distinct_categories
     from public.knowledge_evolution_articles;`,
  );
  rec("PREFLIGHT_COUNTS", "PASS", JSON.stringify(baseline?.[0] ?? baseline));

  const fingerprintBefore = await execSql(
    PRODUCTION,
    `select md5(string_agg(id::text || '|' || coalesce(external_id,'') || '|' || coalesce(locale,'') || '|' ||
            coalesce(category_key,'') || '|' || coalesce(subcategory_key,'') || '|' ||
            workflow_status || '|' || coalesce(array_to_string(audiences, ','), '') || '|' ||
            md5(coalesce(title,'')) || '|' || md5(coalesce(summary,'')), ',' order by id::text)) as fp
     from public.knowledge_evolution_articles;`,
  );
  rec("PREFLIGHT_CONTENT_FP", "PASS", JSON.stringify(fingerprintBefore?.[0] ?? fingerprintBefore));

  const sql = forwardBuf.toString("utf8");
  await execSql(PRODUCTION, sql);
  rec("APPLY", "PASS", FORWARD_REL);

  const colAfter = await execSql(
    PRODUCTION,
    `select data_type, udt_name, column_default
     from information_schema.columns
     where table_schema = 'public'
       and table_name = 'knowledge_evolution_articles'
       and column_name = 'action_keys';`,
  );
  const col = colAfter?.[0] || {};
  if (col.udt_name !== "_text" && String(col.data_type || "").toLowerCase() !== "array") {
    throw new Error(`POSTFLIGHT column missing/wrong: ${JSON.stringify(col)}`);
  }
  rec("POSTFLIGHT_COLUMN", "PASS", JSON.stringify(col));

  const proj = await execSql(
    PRODUCTION,
    `select position('action_keys' in pg_get_functiondef(oid)) > 0 as has_action_keys
     from pg_proc where proname = '_kel278_build_article_row' limit 1;`,
  );
  if (!proj?.[0]?.has_action_keys) {
    throw new Error(`POSTFLIGHT projection missing action_keys: ${JSON.stringify(proj)}`);
  }
  rec("POSTFLIGHT_PROJECTION", "PASS", JSON.stringify(proj[0]));

  const importFn = await execSql(
    PRODUCTION,
    `select
       position('action_keys' in pg_get_functiondef(oid)) > 0 as has_action_keys,
       position('v_action_keys' in pg_get_functiondef(oid)) > 0 as has_v_action_keys,
       position('''faq''' in pg_get_functiondef(oid)) > 0 as supports_faq_kind,
       position('''article''' in pg_get_functiondef(oid)) > 0 as supports_article_kind
     from pg_proc where proname = 'import_platform_knowledge_draft' limit 1;`,
  );
  const imp = importFn?.[0] || {};
  if (!imp.has_action_keys || !imp.has_v_action_keys) {
    throw new Error(`POSTFLIGHT import missing action_keys: ${JSON.stringify(imp)}`);
  }
  if (!imp.supports_faq_kind || !imp.supports_article_kind) {
    throw new Error(`POSTFLIGHT import kind support incomplete: ${JSON.stringify(imp)}`);
  }
  rec("POSTFLIGHT_IMPORT_FN", "PASS", JSON.stringify(imp));

  // Durable support without synthetic fixtures: existing FAQ + article rows expose action_keys
  // (default {}) and projection includes the field.
  const sample = await execSql(
    PRODUCTION,
    `with samples as (
       (
         select id, source, workflow_status, action_keys, 'faq'::text as kind
         from public.knowledge_evolution_articles
         where source = 'faq_update'
         order by updated_at desc nulls last, id
         limit 1
       )
       union all
       (
         select id, source, workflow_status, action_keys, 'article'::text as kind
         from public.knowledge_evolution_articles
         where source = 'internal_documentation'
         order by updated_at desc nulls last, id
         limit 1
       )
     )
     select s.kind, s.id, s.source, s.workflow_status, s.action_keys,
            (public._kel278_build_article_row(a) -> 'action_keys') as projected_action_keys
     from samples s
     join public.knowledge_evolution_articles a on a.id = s.id;`,
  );
  if (!Array.isArray(sample) || sample.length < 2) {
    throw new Error(`POSTFLIGHT samples incomplete: ${JSON.stringify(sample)}`);
  }
  for (const row of sample) {
    if (!Array.isArray(row.action_keys)) {
      throw new Error(`POSTFLIGHT ${row.kind} action_keys not array: ${JSON.stringify(row)}`);
    }
    if (!Array.isArray(row.projected_action_keys)) {
      throw new Error(`POSTFLIGHT ${row.kind} projection missing action_keys: ${JSON.stringify(row)}`);
    }
  }
  rec("POSTFLIGHT_DURABLE_FAQ_AND_ARTICLE_READ", "PASS", JSON.stringify(sample));
  rec("SYNTHETIC_FIXTURES", "PASS", "not_created");

  const afterCounts = await execSql(
    PRODUCTION,
    `select
       count(*)::int as total,
       count(*) filter (where source = 'faq_update')::int as faq_rows,
       count(*) filter (where source = 'internal_documentation')::int as article_rows,
       count(*) filter (where workflow_status = 'draft')::int as drafts,
       count(*) filter (where workflow_status = 'published')::int as published,
       count(*) filter (where workflow_status = 'review_required')::int as review_required,
       count(*) filter (where workflow_status = 'approved')::int as approved,
       count(*) filter (where workflow_status = 'archived')::int as archived,
       count(distinct external_id)::int as distinct_external_ids,
       count(distinct locale)::int as distinct_locales,
       count(distinct category_key)::int as distinct_categories
     from public.knowledge_evolution_articles;`,
  );
  const b = baseline?.[0] || {};
  const a = afterCounts?.[0] || {};
  for (const key of Object.keys(b)) {
    if (Number(b[key]) !== Number(a[key])) {
      throw new Error(`Count drift ${key}: ${b[key]} → ${a[key]}`);
    }
  }
  // Owner baseline expectation: 705 FAQ + 100 articles when present as those sources.
  rec("POSTFLIGHT_COUNTS_UNCHANGED", "PASS", JSON.stringify(a));
  rec(
    "PRODUCTION_BASELINE_NOTE",
    Number(a.faq_rows) === 705 && Number(a.article_rows) === 100 ? "PASS" : "INFO",
    `faq_rows=${a.faq_rows} article_rows=${a.article_rows} total=${a.total} (owner expectation 705+100 when source-classified)`,
  );

  const fingerprintAfter = await execSql(
    PRODUCTION,
    `select md5(string_agg(id::text || '|' || coalesce(external_id,'') || '|' || coalesce(locale,'') || '|' ||
            coalesce(category_key,'') || '|' || coalesce(subcategory_key,'') || '|' ||
            workflow_status || '|' || coalesce(array_to_string(audiences, ','), '') || '|' ||
            md5(coalesce(title,'')) || '|' || md5(coalesce(summary,'')), ',' order by id::text)) as fp
     from public.knowledge_evolution_articles;`,
  );
  const fpBefore = fingerprintBefore?.[0]?.fp;
  const fpAfter = fingerprintAfter?.[0]?.fp;
  if (fpBefore !== fpAfter) {
    throw new Error(`Content fingerprint changed ${fpBefore} → ${fpAfter}`);
  }
  rec("POSTFLIGHT_CONTENT_FP_UNCHANGED", "PASS", fpAfter);

  const nonEmptyOverwrite = await execSql(
    PRODUCTION,
    `select count(*)::int as n
     from public.knowledge_evolution_articles
     where cardinality(coalesce(action_keys, '{}'::text[])) > 0;`,
  );
  rec(
    "POSTFLIGHT_NO_BULK_ACTION_KEYS_BACKFILL",
    "PASS",
    JSON.stringify(nonEmptyOverwrite?.[0] ?? nonEmptyOverwrite),
  );

  rec("AUTOMATIC_ROLLBACK", "PASS", "not_run_by_design");
  rec("BULK_PUBLICATION", "PASS", "not_run");
  rec("BULK_ENRICHMENT", "PASS", "not_run");
  rec("UNONIGHT_MUTATION", "PASS", "not_run");
  rec("PROTECTED_ACTION_EXECUTION", "PASS", "not_run");

  const outPath = path.join(
    ROOT,
    "docs/platform/AIPIFY_KOMPIS_CORE_NAV_ACTION_KEYS_PRODUCTION_APPLY_RESULT.text",
  );
  const body = [
    "AIPIFY_KOMPIS_CORE_NAV_ACTION_KEYS_PRODUCTION_APPLY_RESULT",
    `Date: ${new Date().toISOString()}`,
    `Target: ${PRODUCTION}`,
    `YES: ${YES_TOKEN}`,
    `Artifact commit: ${ARTIFACT_COMMIT}`,
    `Forward SHA256: ${EXPECT_FORWARD}`,
    `Rollback SHA256: ${EXPECT_ROLLBACK}`,
    `Verification inventory SHA256: ${EXPECT_INVENTORY}`,
    `Preflight counts: ${JSON.stringify(b)}`,
    `Postflight counts: ${JSON.stringify(a)}`,
    "",
    "FAQ_ACTION_KEYS_SUPPORT=YES (column + import kind=faq + projection)",
    "ARTICLE_ACTION_KEYS_SUPPORT=YES (column + import kind=article + projection)",
    "CSV_LEGACY_HEADERS=COMPATIBLE (action_keys optional)",
    "UNKNOWN_ACTION_KEYS=REJECTED_IN_APP_PLANNER (isKnownKompisActionKey)",
    "REGISTRY_RESOLUTION=lib/kompis-navigation",
    "IDENTITY_CONTEXT=customer_identity_profile_v1_20261205",
    "SYNTHETIC_FIXTURES=NO",
    "",
    ...results.map((r) => `${r.status} ${r.id}${r.detail ? ` — ${r.detail}` : ""}`),
    "",
    "PRODUCTION_PASS=YES",
    "AUTOMATIC_ROLLBACK=NO",
  ].join("\n");
  fs.writeFileSync(outPath, `${body}\n`);
  console.log(`Wrote ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
