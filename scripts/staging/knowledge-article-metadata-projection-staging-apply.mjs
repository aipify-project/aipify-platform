#!/usr/bin/env node
/**
 * YES_STAGING_KNOWLEDGE_ARTICLE_METADATA_PROJECTION_V1_AUEDUGIH
 * Staging ONLY: auedugihkduoaikfusqe
 * Preflight → apply sealed projection SQL → postflight.
 * Production FORBIDDEN. No automatic rollback. No FAQ mutation.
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
const YES_TOKEN = "YES_STAGING_KNOWLEDGE_ARTICLE_METADATA_PROJECTION_V1_AUEDUGIH";
const FORWARD_REL =
  "docs/platform/sql-candidates/20261205103000_staging_knowledge_article_metadata_projection_v1.sql";
const ROLLBACK_REL =
  "docs/platform/sql-candidates/staging_knowledge_article_metadata_projection_rollback_v1.sql";
const EXPECT_SHA = "65222f585f9c8ba28ab63f5e4b4541497af4f47c174b143bbf74779edc70e8b1";
const ROLLBACK_SHA = "54914f1ff818e19f96940d83d8980ca45907fe953c29576574cb2203ecdfe309";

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
  const execute = process.env.AIPIFY_KNOWLEDGE_ARTICLE_METADATA_PROJECTION_STAGING_EXECUTE === "1";
  const observed =
    process.env.AIPIFY_KNOWLEDGE_ARTICLE_METADATA_PROJECTION_STAGING_OBSERVED_PROJECT_REF || "";
  const yes = process.env.AIPIFY_KNOWLEDGE_ARTICLE_METADATA_PROJECTION_STAGING_YES || process.argv[2] || "";

  console.log(`Knowledge metadata projection Staging apply → ${STAGING}`);
  if (!execute) throw new Error("Missing AIPIFY_KNOWLEDGE_ARTICLE_METADATA_PROJECTION_STAGING_EXECUTE=1");
  if (observed !== STAGING) {
    throw new Error(
      `Observed project ref mismatch: expected=${STAGING} got=${observed || "(empty)"}`,
    );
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

  const identity = await execSql(
    STAGING,
    `select current_database() as db, current_setting('request.jwt.claim.role', true) as jwt_role;`,
  );
  rec("PREFLIGHT_IDENTITY", "PASS", JSON.stringify(identity?.[0] ?? identity));

  const before = await execSql(
    STAGING,
    `select
       position('category_key' in pg_get_functiondef(oid)) as has_cat,
       position('external_id' in pg_get_functiondef(oid)) as has_ext,
       position('ownership_scope' in pg_get_functiondef(oid)) as has_own
     from pg_proc
     where proname = '_kel278_build_article_row'
     limit 1;`,
  );
  rec("PREFLIGHT_PROJECTION", "PASS", JSON.stringify(before?.[0] ?? before));

  const faqBefore = await execSql(
    STAGING,
    `select count(*)::int as faq_count
     from public.knowledge_evolution_articles
     where workflow_status = 'published';`,
  );
  rec("PREFLIGHT_PUBLISHED_COUNT", "PASS", JSON.stringify(faqBefore?.[0] ?? faqBefore));

  const sql = fs.readFileSync(path.join(ROOT, FORWARD_REL), "utf8");
  await execSql(STAGING, sql);
  rec("APPLY", "PASS", FORWARD_REL);

  const after = await execSql(
    STAGING,
    `select
       position('category_key' in pg_get_functiondef(oid)) > 0 as has_cat,
       position('external_id' in pg_get_functiondef(oid)) > 0 as has_ext,
       position('locale' in pg_get_functiondef(oid)) > 0 as has_locale,
       position('subcategory_key' in pg_get_functiondef(oid)) > 0 as has_sub,
       position('ownership_scope' in pg_get_functiondef(oid)) > 0 as has_own
     from pg_proc
     where proname = '_kel278_build_article_row'
     limit 1;`,
  );
  const row = after?.[0] || {};
  if (!row.has_cat || !row.has_ext || !row.has_locale || !row.has_sub || !row.has_own) {
    throw new Error(`POSTFLIGHT projection incomplete: ${JSON.stringify(row)}`);
  }
  rec("POSTFLIGHT_PROJECTION", "PASS", JSON.stringify(row));

  const faqAfter = await execSql(
    STAGING,
    `select count(*)::int as faq_count
     from public.knowledge_evolution_articles
     where workflow_status = 'published';`,
  );
  const beforeCount = Number(faqBefore?.[0]?.faq_count ?? -1);
  const afterCount = Number(faqAfter?.[0]?.faq_count ?? -2);
  if (beforeCount !== afterCount) {
    throw new Error(`Published count changed ${beforeCount} → ${afterCount}`);
  }
  rec("POSTFLIGHT_PUBLISHED_COUNT", "PASS", String(afterCount));
  rec("AUTOMATIC_ROLLBACK", "PASS", "not_run_by_design");

  const outPath = path.join(
    ROOT,
    "docs/platform/AIPIFY_KNOWLEDGE_ARTICLE_METADATA_PROJECTION_STAGING_APPLY_RESULT.text",
  );
  const body = [
    "AIPIFY_KNOWLEDGE_ARTICLE_METADATA_PROJECTION_STAGING_APPLY_RESULT",
    `Date: ${new Date().toISOString()}`,
    `Target: ${STAGING}`,
    `YES: ${YES_TOKEN}`,
    `Forward SHA256: ${EXPECT_SHA}`,
    `Rollback SHA256: ${ROLLBACK_SHA}`,
    "",
    ...results.map((r) => `${r.status} ${r.id}${r.detail ? ` — ${r.detail}` : ""}`),
    "",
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
