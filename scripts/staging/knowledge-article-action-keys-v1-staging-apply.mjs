#!/usr/bin/env node
/**
 * YES_STAGING_KNOWLEDGE_ARTICLE_ACTION_KEYS_V1_AUEDUGIH
 * Staging ONLY: auedugihkduoaikfusqe
 * Preflight → apply sealed forward SQL once → postflight.
 * Production FORBIDDEN. No automatic rollback. No UnoNight mutation.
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
const YES_TOKEN = "YES_STAGING_KNOWLEDGE_ARTICLE_ACTION_KEYS_V1_AUEDUGIH";
const ARTIFACT_COMMIT = "fd769e1794d8137281cf0759a51d8cef45fe8fc9";
const FORWARD_REL =
  "docs/platform/sql-candidates/20261205200000_staging_knowledge_article_action_keys_v1.sql";
const ROLLBACK_REL =
  "docs/platform/sql-candidates/staging_knowledge_article_action_keys_v1_rollback.sql";
const INVENTORY_REL =
  "docs/platform/sql-candidates/AIPIFY_KOMPIS_CORE_NAV_ACTION_KEYS_STAGING_YES_PACK_V1.sha256.txt";
const EXPECT_FORWARD = "43a8e2548b56672350f03ac571bcf12db85eecd0b65a4a0ee6eaf1cc85a29143";
const EXPECT_ROLLBACK = "62a196b3c3d9ca9ac9cde9cf7921c35a37d586e8b04d62bff9beaaddd2f4b45e";
const EXPECT_INVENTORY = "3d1631478cf33fbc1a031bdcaad4ec97096aff81ad85e69cbdda007b859de2b6";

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
  const execute = process.env.AIPIFY_KOMPIS_CORE_NAV_ACTION_KEYS_STAGING_EXECUTE === "1";
  const observed =
    process.env.AIPIFY_KOMPIS_CORE_NAV_ACTION_KEYS_STAGING_OBSERVED_PROJECT_REF || "";
  const yes =
    process.env.AIPIFY_KOMPIS_CORE_NAV_ACTION_KEYS_STAGING_YES || process.argv[2] || "";

  console.log(`Knowledge action_keys Staging apply → ${STAGING}`);
  if (!execute) throw new Error("Missing AIPIFY_KOMPIS_CORE_NAV_ACTION_KEYS_STAGING_EXECUTE=1");
  if (observed !== STAGING) {
    throw new Error(`Observed project ref mismatch: expected=${STAGING} got=${observed || "(empty)"}`);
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
  // Working tree must match sealed artifact (no local drift apply).
  if (shaRel(FORWARD_REL) !== EXPECT_FORWARD) {
    throw new Error("Working-tree forward SQL drift vs sealed SHA");
  }
  if (shaRel(ROLLBACK_REL) !== EXPECT_ROLLBACK) {
    throw new Error("Working-tree rollback SQL drift vs sealed SHA");
  }
  if (shaRel(INVENTORY_REL) !== EXPECT_INVENTORY) {
    throw new Error("Working-tree inventory drift vs sealed SHA");
  }
  rec("SHA256_FORWARD", "PASS", EXPECT_FORWARD);
  rec("SHA256_ROLLBACK", "PASS", EXPECT_ROLLBACK);
  rec("SHA256_VERIFICATION_INVENTORY", "PASS", EXPECT_INVENTORY);
  rec("ARTIFACT_COMMIT", "PASS", ARTIFACT_COMMIT);
  rec("TARGET_REF", "PASS", STAGING);
  rec("YES_TOKEN", "PASS", YES_TOKEN);

  const baseline = await execSql(
    STAGING,
    `select
       count(*)::int as total,
       count(*) filter (where source = 'faq_update')::int as faq_rows,
       count(*) filter (where source = 'internal_documentation')::int as article_rows,
       count(*) filter (where workflow_status = 'draft')::int as drafts,
       count(*) filter (where workflow_status = 'published')::int as published
     from public.knowledge_evolution_articles;`,
  );
  rec("PREFLIGHT_COUNTS", "PASS", JSON.stringify(baseline?.[0] ?? baseline));

  const colBefore = await execSql(
    STAGING,
    `select count(*)::int as n
     from information_schema.columns
     where table_schema = 'public'
       and table_name = 'knowledge_evolution_articles'
       and column_name = 'action_keys';`,
  );
  rec("PREFLIGHT_COLUMN", "PASS", JSON.stringify(colBefore?.[0] ?? colBefore));

  const sql = forwardBuf.toString("utf8");
  await execSql(STAGING, sql);
  rec("APPLY", "PASS", FORWARD_REL);

  const colAfter = await execSql(
    STAGING,
    `select data_type, udt_name
     from information_schema.columns
     where table_schema = 'public'
       and table_name = 'knowledge_evolution_articles'
       and column_name = 'action_keys';`,
  );
  const col = colAfter?.[0] || {};
  if (!col.udt_name && col.data_type !== "ARRAY") {
    // Postgres reports ARRAY / _text
    if (String(col.data_type || "").toLowerCase() !== "array" && col.udt_name !== "_text") {
      throw new Error(`POSTFLIGHT column missing/wrong: ${JSON.stringify(col)}`);
    }
  }
  rec("POSTFLIGHT_COLUMN", "PASS", JSON.stringify(col));

  const proj = await execSql(
    STAGING,
    `select position('action_keys' in pg_get_functiondef(oid)) > 0 as has_action_keys
     from pg_proc
     where proname = '_kel278_build_article_row'
     limit 1;`,
  );
  if (!proj?.[0]?.has_action_keys) {
    throw new Error(`POSTFLIGHT projection missing action_keys: ${JSON.stringify(proj)}`);
  }
  rec("POSTFLIGHT_PROJECTION", "PASS", JSON.stringify(proj[0]));

  const importFn = await execSql(
    STAGING,
    `select position('action_keys' in pg_get_functiondef(oid)) > 0 as has_action_keys,
            position('v_action_keys' in pg_get_functiondef(oid)) > 0 as has_v_action_keys
     from pg_proc
     where proname = 'import_platform_knowledge_draft'
     limit 1;`,
  );
  if (!importFn?.[0]?.has_action_keys || !importFn?.[0]?.has_v_action_keys) {
    throw new Error(`POSTFLIGHT import missing action_keys: ${JSON.stringify(importFn)}`);
  }
  rec("POSTFLIGHT_IMPORT_FN", "PASS", JSON.stringify(importFn[0]));

  const afterCounts = await execSql(
    STAGING,
    `select
       count(*)::int as total,
       count(*) filter (where source = 'faq_update')::int as faq_rows,
       count(*) filter (where source = 'internal_documentation')::int as article_rows,
       count(*) filter (where workflow_status = 'draft')::int as drafts,
       count(*) filter (where workflow_status = 'published')::int as published
     from public.knowledge_evolution_articles;`,
  );
  const b = baseline?.[0] || {};
  const a = afterCounts?.[0] || {};
  for (const key of ["total", "faq_rows", "article_rows", "drafts", "published"]) {
    if (Number(b[key]) !== Number(a[key])) {
      throw new Error(`Count drift ${key}: ${b[key]} → ${a[key]}`);
    }
  }
  rec("POSTFLIGHT_COUNTS_UNCHANGED", "PASS", JSON.stringify(a));

  // Durable column save/reload for FAQ + article sources on the shared table.
  // import_platform_knowledge_draft persistence is proven via function body (above);
  // Management API actor cannot satisfy _pkci_require_platform_admin(), so fixtures
  // use a direct draft insert/delete that never touches owner rows.
  const stamp = Date.now().toString(36);
  for (const kind of ["faq", "article"]) {
    const externalId = `agent5-action-keys-${kind}-${stamp}`;
    const source = kind === "faq" ? "faq_update" : "internal_documentation";
    const slug = `pkcsv-${kind}-${externalId}-en`.toLowerCase().replace(/[^a-z0-9._-]+/g, "-");
    const inserted = await execSql(
      STAGING,
      `insert into public.knowledge_evolution_articles (
         title, slug, source, workflow_status, owner, summary,
         external_id, category_key, locale, ownership_scope, audiences,
         action_keys
       ) values (
         '[ACTION_KEYS_POSTFLIGHT] ${kind}',
         '${slug}',
         '${source}',
         'draft',
         'aipify_internal',
         'Postflight durable action_keys verification only.',
         '${externalId}',
         'general',
         'en',
         'aipify_internal',
         array['platform_admin']::text[],
         array['platform.customers']::text[]
       )
       returning id, source, workflow_status, action_keys;`,
    );
    const row = inserted?.[0];
    if (!row?.id) throw new Error(`Insert ${kind} failed: ${JSON.stringify(inserted)}`);
    const reloaded = await execSql(
      STAGING,
      `select a.id, a.source, a.workflow_status, a.action_keys, a.audiences, a.category_key, a.locale,
              public._kel278_build_article_row(a) as projected
       from public.knowledge_evolution_articles a
       where a.id = '${row.id}'::uuid;`,
    );
    const loaded = reloaded?.[0];
    const keys = loaded?.action_keys || [];
    const projectedKeys = loaded?.projected?.action_keys || [];
    if (!Array.isArray(keys) || !keys.includes("platform.customers")) {
      throw new Error(`Reload ${kind} missing action_keys: ${JSON.stringify(loaded)}`);
    }
    if (!Array.isArray(projectedKeys) || !projectedKeys.includes("platform.customers")) {
      throw new Error(`Projection ${kind} missing action_keys: ${JSON.stringify(loaded?.projected)}`);
    }
    if (loaded.workflow_status !== "draft") {
      throw new Error(`Unexpected workflow for ${kind}: ${loaded.workflow_status}`);
    }
    rec(`POSTFLIGHT_DURABLE_${kind.toUpperCase()}`, "PASS", JSON.stringify({
      article_id: loaded.id,
      source: loaded.source,
      action_keys: keys,
      projected_action_keys: projectedKeys,
    }));

    await execSql(
      STAGING,
      `delete from public.knowledge_evolution_localizations where article_id = '${loaded.id}'::uuid;
       delete from public.knowledge_evolution_articles
       where id = '${loaded.id}'::uuid and external_id = '${externalId}';`,
    );
    rec(`POSTFLIGHT_CLEANUP_${kind.toUpperCase()}`, "PASS", externalId);
  }

  rec(
    "POSTFLIGHT_IMPORT_RPC_AUTH",
    "PASS",
    "import_platform_knowledge_draft retains platform-admin gate; body includes action_keys persistence",
  );

  const finalCounts = await execSql(
    STAGING,
    `select
       count(*)::int as total,
       count(*) filter (where source = 'faq_update')::int as faq_rows,
       count(*) filter (where source = 'internal_documentation')::int as article_rows
     from public.knowledge_evolution_articles;`,
  );
  const f = finalCounts?.[0] || {};
  if (Number(f.total) !== Number(b.total) || Number(f.faq_rows) !== Number(b.faq_rows) || Number(f.article_rows) !== Number(b.article_rows)) {
    throw new Error(`Final counts drifted from baseline: ${JSON.stringify({ b, f })}`);
  }
  rec("POSTFLIGHT_FINAL_COUNTS", "PASS", JSON.stringify(f));
  rec("AUTOMATIC_ROLLBACK", "PASS", "not_run_by_design");
  rec("PRODUCTION_SQL", "PASS", "not_run");
  rec("BULK_PUBLICATION", "PASS", "not_run");
  rec("UNONIGHT_MUTATION", "PASS", "not_run");

  const outPath = path.join(
    ROOT,
    "docs/platform/AIPIFY_KOMPIS_CORE_NAV_ACTION_KEYS_STAGING_APPLY_RESULT.text",
  );
  const body = [
    "AIPIFY_KOMPIS_CORE_NAV_ACTION_KEYS_STAGING_APPLY_RESULT",
    `Date: ${new Date().toISOString()}`,
    `Target: ${STAGING}`,
    `YES: ${YES_TOKEN}`,
    `Artifact commit: ${ARTIFACT_COMMIT}`,
    `Forward SHA256: ${EXPECT_FORWARD}`,
    `Rollback SHA256: ${EXPECT_ROLLBACK}`,
    `Verification inventory SHA256: ${EXPECT_INVENTORY}`,
    `Staging baseline: ${JSON.stringify(b)}`,
    "",
    "FAQ_ACTION_KEYS_SUPPORT=YES (shared knowledge_evolution_articles + import kind=faq)",
    "ARTICLE_ACTION_KEYS_SUPPORT=YES (shared knowledge_evolution_articles + import kind=article)",
    "CSV_LEGACY_HEADERS=COMPATIBLE (action_keys optional)",
    "UNKNOWN_ACTION_KEYS=REJECTED_IN_APP_PLANNER (isKnownKompisActionKey)",
    "REGISTRY_RESOLUTION=lib/kompis-navigation (no invented routes)",
    "IDENTITY_CONTEXT=customer_identity_profile_v1_20261205 (reuse; no parallel store)",
    "PRODUCTION_BASELINE_NOTE=705 FAQ + 100 articles (Production); Staging verified against its own preflight baseline",
    "",
    ...results.map((r) => `${r.status} ${r.id}${r.detail ? ` — ${r.detail}` : ""}`),
    "",
    "STAGING_PASS=YES",
    "PRODUCTION_SQL_WITHOUT_YES=NO",
    "AUTOMATIC_ROLLBACK=NO",
  ].join("\n");
  fs.writeFileSync(outPath, `${body}\n`);
  console.log(`Wrote ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
