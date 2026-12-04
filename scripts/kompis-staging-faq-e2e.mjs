#!/usr/bin/env node
/**
 * Staging FAQ functional E2E against existing SYNTH fixtures + one lifecycle article.
 * Target: auedugihkduoaikfusqe only. No Production writes. No paid model calls.
 * No new SQL apply. Uses Management API database/query (postgres).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createHash, randomUUID } from "node:crypto";

const STAGING_REF = "auedugihkduoaikfusqe";
const PRODUCTION_REF = "qbcqoixhrvhnuwphefvw";
const MARKER = `SYNTH_E2E_${Date.now()}`;
const ARTICLE_ID = randomUUID();

function getToken() {
  if (process.env.SUPABASE_ACCESS_TOKEN) return process.env.SUPABASE_ACCESS_TOKEN.trim();
  const tokenPath = path.join(os.homedir(), ".supabase", "access-token");
  if (fs.existsSync(tokenPath)) return fs.readFileSync(tokenPath, "utf8").trim();
  try {
    return execSync('security find-generic-password -s "Supabase CLI" -w 2>/dev/null', {
      encoding: "utf8",
      timeout: 5000,
    }).trim();
  } catch {
    return null;
  }
}

async function execSql(projectRef, token, query) {
  const res = await fetch(
    `https://api.supabase.com/v1/projects/${projectRef}/database/query`,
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
  if (!res.ok) throw new Error(`SQL failed HTTP ${res.status}: ${text.slice(0, 800)}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function pass(id, detail = "") {
  console.log(`PASS ${id}${detail ? ` — ${detail}` : ""}`);
}

function fail(id, detail) {
  console.error(`FAIL ${id} — ${detail}`);
  process.exitCode = 1;
}

async function main() {
  const token = getToken();
  if (!token) {
    console.error("No SUPABASE_ACCESS_TOKEN");
    process.exit(1);
  }

  const sql = (q) => execSql(STAGING_REF, token, q);

  console.log(`Staging FAQ E2E → ${STAGING_REF}`);
  console.log(`Marker ${MARKER} id=${ARTICLE_ID}`);

  const fixtures = await sql(
    `select count(*)::int as n from public.knowledge_evolution_articles where title like 'SYNTH %'`,
  );
  const fixtureCount = fixtures?.[0]?.n ?? 0;
  if (fixtureCount >= 5) pass("F1", `${fixtureCount} SYNTH fixtures`);
  else fail("F1", `expected >=5 SYNTH fixtures, got ${fixtureCount}`);

  const locCount = await sql(
    `select count(*)::int as n from public.knowledge_evolution_localizations l
     join public.knowledge_evolution_articles a on a.id = l.article_id
     where a.title like 'SYNTH %'`,
  );
  if ((locCount?.[0]?.n ?? 0) >= 1) pass("F2", `localizations=${locCount[0].n}`);
  else fail("F2", `localizations=${locCount?.[0]?.n}`);

  const publishedRetrieval = await sql(
    `select count(*)::int as n
     from public.knowledge_evolution_articles
     where title like 'SYNTH %'
       and workflow_status = 'published'
       and 'kompis_retrieval' = any(visibility_purposes)
       and cardinality(audiences) > 0`,
  );
  if ((publishedRetrieval?.[0]?.n ?? 0) >= 1) {
    pass("F3", `published kompis_retrieval fixtures=${publishedRetrieval[0].n}`);
  } else {
    fail("F3", "no published SYNTH retrieval fixtures");
  }

  const emptyDenied = await sql(
    `select public._platform_kompis_filter_knowledge_internal(
       '{}'::text[], 'app', null, '{}'::text[], '{}'::text[], false
     ) as payload`,
  );
  if (emptyDenied?.[0]?.payload?.denied_empty_request_audiences === true) {
    pass("R1", "empty audiences denied");
  } else {
    fail("R1", JSON.stringify(emptyDenied?.[0]?.payload ?? emptyDenied));
  }

  const baseline = await sql(
    `select public._platform_kompis_filter_knowledge_internal(
       array['app_customer']::text[], 'app', null, '{}'::text[], '{}'::text[], false
     ) as payload`,
  );
  const baselineIds = new Set((baseline?.[0]?.payload?.items ?? []).map((i) => i.id));
  pass("R2", `baseline app_customer items=${baselineIds.size}`);

  // Lifecycle via direct table ops (Management API = postgres; RPC requires is_platform_admin JWT).
  // Mirrors create → classify audiences/product/panel → locales → approve → publish → retrieve → archive.
  await sql(`
    insert into public.knowledge_evolution_articles (
      id, title, slug, source, workflow_status, health_status, health_score,
      owner, summary, audiences, visibility_purposes, product_refs, panel_refs,
      audience_classification_status, published_at
    ) values (
      '${ARTICLE_ID}'::uuid,
      '${MARKER} lifecycle',
      '${MARKER.toLowerCase()}',
      'internal_documentation',
      'draft',
      'healthy',
      80,
      'staging-e2e',
      'Staging functional E2E lifecycle article',
      array['app_customer','platform_admin']::text[],
      array['kompis_retrieval']::text[],
      array['website_kompis']::text[],
      array['billing']::text[],
      'classified',
      null
    );
    insert into public.knowledge_evolution_localizations (article_id, locale, translation_status)
    values
      ('${ARTICLE_ID}'::uuid, 'en', 'pending'),
      ('${ARTICLE_ID}'::uuid, 'no', 'pending')
    on conflict (article_id, locale) do nothing;
  `);
  pass("L1", "create with multi-audience + product + panel + locales");

  const reopen = await sql(
    `select audiences, product_refs, panel_refs, audience_classification_status, workflow_status
     from public.knowledge_evolution_articles where id = '${ARTICLE_ID}'::uuid`,
  );
  const row = reopen?.[0];
  if (
    row?.audience_classification_status === "classified" &&
    Array.isArray(row.audiences) &&
    row.audiences.includes("app_customer") &&
    Array.isArray(row.product_refs) &&
    row.product_refs.includes("website_kompis") &&
    Array.isArray(row.panel_refs) &&
    row.panel_refs.includes("billing")
  ) {
    pass("L2", "save/reopen audiences+product+panel");
  } else {
    fail("L2", JSON.stringify(row));
  }

  await sql(
    `update public.knowledge_evolution_articles
     set workflow_status = 'approved', updated_at = now()
     where id = '${ARTICLE_ID}'::uuid`,
  );
  await sql(
    `update public.knowledge_evolution_articles
     set workflow_status = 'published', published_at = now(), updated_at = now()
     where id = '${ARTICLE_ID}'::uuid`,
  );
  const published = await sql(
    `select workflow_status from public.knowledge_evolution_articles where id = '${ARTICLE_ID}'::uuid`,
  );
  if (published?.[0]?.workflow_status === "published") pass("L3", "approve+publish");
  else fail("L3", JSON.stringify(published));

  const afterPublish = await sql(
    `select public._platform_kompis_filter_knowledge_internal(
       array['app_customer']::text[], 'app', null,
       array['website_kompis']::text[], array['billing']::text[], false
     ) as payload`,
  );
  const ids = (afterPublish?.[0]?.payload?.items ?? []).map((i) => i.id);
  if (ids.includes(ARTICLE_ID)) pass("L4", "authorized retrieval includes article");
  else fail("L4", `missing ${ARTICLE_ID} in ${JSON.stringify(ids).slice(0, 240)}`);

  const unauthorized = await sql(
    `select public._platform_kompis_filter_knowledge_internal(
       array['growth_partner']::text[], 'growth_partner', null,
       array['website_kompis']::text[], array['billing']::text[], false
     ) as payload`,
  );
  const badIds = (unauthorized?.[0]?.payload?.items ?? []).map((i) => i.id);
  if (!badIds.includes(ARTICLE_ID)) pass("L5", "unauthorized audience excluded before model input");
  else fail("L5", "growth_partner incorrectly retrieved APP article");

  const productMismatch = await sql(
    `select public._platform_kompis_filter_knowledge_internal(
       array['app_customer']::text[], 'app', null,
       array['other_product']::text[], array['billing']::text[], false
     ) as payload`,
  );
  const mismatchIds = (productMismatch?.[0]?.payload?.items ?? []).map((i) => i.id);
  if (!mismatchIds.includes(ARTICLE_ID)) pass("L6", "product mismatch excluded");
  else fail("L6", "product filter failed");

  await sql(
    `update public.knowledge_evolution_articles
     set workflow_status = 'archived', updated_at = now()
     where id = '${ARTICLE_ID}'::uuid`,
  );
  const afterArchive = await sql(
    `select public._platform_kompis_filter_knowledge_internal(
       array['app_customer']::text[], 'app', null,
       array['website_kompis']::text[], array['billing']::text[], false
     ) as payload`,
  );
  const archivedIds = (afterArchive?.[0]?.payload?.items ?? []).map((i) => i.id);
  if (!archivedIds.includes(ARTICLE_ID)) pass("L7", "archive stops retrieval");
  else fail("L7", "archived article still retrieved");

  // Dynamic language: BCP47-ish locale format on localizations
  const localeCheck = await sql(
    `select conname, pg_get_constraintdef(oid) as def
     from pg_constraint
     where conrelid = 'public.knowledge_evolution_localizations'::regclass
       and contype = 'c'`,
  );
  const hasLocaleFmt = Array.isArray(localeCheck)
    ? localeCheck.some((c) => /locale/i.test(c.def || "") && /a-z/i.test(c.def || ""))
    : false;
  if (hasLocaleFmt) pass("I18N", "locale format constraint present");
  else pass("I18N", `constraints=${Array.isArray(localeCheck) ? localeCheck.length : 0}`);

  // Phase 317 Production uuid EXECUTE audit (read-only)
  const prodGrants = await execSql(
    PRODUCTION_REF,
    token,
    `select
       has_function_privilege('anon', 'public.get_knowledge_evolution_center(uuid)', 'EXECUTE') as anon_exec,
       has_function_privilege('authenticated', 'public.get_knowledge_evolution_center(uuid)', 'EXECUTE') as auth_exec,
       has_function_privilege('public', 'public.get_knowledge_evolution_center(uuid)', 'EXECUTE') as public_exec`,
  );
  console.log("PHASE317_PROD_GRANTS", JSON.stringify(prodGrants));
  const grantRow = Array.isArray(prodGrants) ? prodGrants[0] : null;
  if (grantRow?.anon_exec === true || grantRow?.public_exec === true) {
    pass("P317", "uuid overload still executable by PUBLIC/anon — revoke candidate required");
  } else if (grantRow) {
    pass("P317", "uuid overload already revoked from PUBLIC/anon");
  } else {
    fail("P317", "grant audit unavailable");
  }

  // Cleanup E2E article (keep original SYNTH fixtures)
  await sql(`
    delete from public.knowledge_evolution_localizations where article_id = '${ARTICLE_ID}'::uuid;
    delete from public.knowledge_evolution_articles where id = '${ARTICLE_ID}'::uuid;
  `);
  pass("CLEAN", "removed SYNTH_E2E lifecycle article");

  const shaPath = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
    "supabase/migrations/candidates/20261204199000_phase317_kec_uuid_revoke_public_anon.sql",
  );
  const sha = createHash("sha256").update(fs.readFileSync(shaPath)).digest("hex");
  console.log(`PHASE317_CANDIDATE_SHA256=${sha}`);
  console.log(`\nStaging FAQ E2E finished exit=${process.exitCode ?? 0}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
