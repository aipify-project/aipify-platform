#!/usr/bin/env node
/**
 * YES_PRODUCTION_PLATFORM_KNOWLEDGE_CATEGORY_IDENTITY_V1_QBCQOIX
 * Production ONLY: qbcqoixhrvhnuwphefvw
 * Preflight → apply sealed SQL once → postflight.
 * No Staging. No CSV fixtures. No bulk. No UnoNight mutation.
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

const APPLY_REL =
  "docs/platform/sql-candidates/20261205195500_production_platform_knowledge_category_identity_v1.sql";
const ROLLBACK_REL =
  "docs/platform/sql-candidates/production_platform_knowledge_category_identity_rollback_v1.sql";
const VERIFY_REL =
  "docs/platform/sql-candidates/production_platform_knowledge_category_identity_verify_readonly_v1.sql";

const EXPECT = {
  apply: "8780700d2975e57bc04068207b7e79a250c4dd72f214367afac5dc32dda67e11",
  rollback: "0606fe4f89d721462a6abbf7bcf3c9622b58e811a5a32534e462947a742cc5e9",
  verify: "3152f0b7ecd0a7c7caed99a1cb96a61b6b49240b527ebf6238513f2781486058",
  commit: "7a28dc93689d06f9c3894ce8989bdf728c55ab7c",
};

const TOKEN = "YES_PRODUCTION_PLATFORM_KNOWLEDGE_CATEGORY_IDENTITY_V1_QBCQOIX";
const FAQ_BASELINE = 6451;
const results = [];
function rec(id, status, detail = "") {
  results.push({ id, status, detail: String(detail).slice(0, 1500) });
  console.log(`${status} ${id}${detail ? ` — ${String(detail).slice(0, 280)}` : ""}`);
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

function sha(rel) {
  return createHash("sha256").update(fs.readFileSync(path.join(ROOT, rel))).digest("hex");
}

function assertGuards() {
  if (process.env.AIPIFY_PLATFORM_KNOWLEDGE_CATEGORY_IDENTITY_PRODUCTION_EXECUTE !== "1") {
    throw new Error("EXECUTE flag missing");
  }
  if (
    process.env.AIPIFY_PLATFORM_KNOWLEDGE_CATEGORY_IDENTITY_PRODUCTION_OBSERVED_PROJECT_REF !==
    PRODUCTION
  ) {
    throw new Error("OBSERVED_PROJECT_REF mismatch");
  }
  if (
    process.env.AIPIFY_PLATFORM_KNOWLEDGE_CATEGORY_IDENTITY_PRODUCTION_OBSERVED_PROJECT_REF ===
    STAGING
  ) {
    throw new Error("Staging ref forbidden for Production pack");
  }
}

async function execSql(ref, query) {
  if (ref !== PRODUCTION) throw new Error(`Refusing non-production project ${ref}`);
  if (ref === STAGING) throw new Error("Staging forbidden");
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
  if (!res.ok) throw new Error(`SQL HTTP ${res.status}: ${text.slice(0, 2500)}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function main() {
  assertGuards();
  rec("TOKEN", "PASS", TOKEN);
  rec("TARGET_REF", "PASS", PRODUCTION);
  rec("NO_STAGING_REPLAY", "PASS", "confirmed");
  rec("NO_SYNTHETIC_CSV", "PASS", "confirmed");

  for (const [k, rel] of Object.entries({
    apply: APPLY_REL,
    rollback: ROLLBACK_REL,
    verify: VERIFY_REL,
  })) {
    const actual = sha(rel);
    if (actual !== EXPECT[k]) throw new Error(`SHA mismatch ${k}: ${actual}`);
    rec(`SHA256_${k.toUpperCase()}`, "PASS", actual);
  }

  const applyAtCommit = execSync(`git show ${EXPECT.commit}:${APPLY_REL} | shasum -a 256`, {
    cwd: ROOT,
    encoding: "utf8",
  })
    .trim()
    .split(/\s+/)[0];
  if (applyAtCommit !== EXPECT.apply) throw new Error("Commit apply SHA mismatch");
  rec("IMMUTABLE_COMMIT", "PASS", EXPECT.commit);

  const proj = await execSql(PRODUCTION, `select current_database() as db`);
  rec("PROJECT_PROBE", "PASS", JSON.stringify(proj?.[0] ?? proj));

  // Sealed verify RO references KE identity columns in CASE ELSE; Postgres validates
  // those columns at parse time before apply. Preflight uses an equivalent RO probe;
  // sealed verify SHA is checked above and runs in postflight after columns exist.
  const preVerify = await execSql(
    PRODUCTION,
    `select jsonb_build_object(
      'project_expectation', 'qbcqoixhrvhnuwphefvw',
      'has_platform_knowledge_categories', to_regclass('public.platform_knowledge_categories') is not null,
      'has_import_rpc', to_regprocedure('public.import_platform_knowledge_draft(jsonb)') is not null,
      'ke_table', to_regclass('public.knowledge_evolution_articles') is not null,
      'ke_columns_pre', (
        select jsonb_build_object(
          'external_id', exists (select 1 from information_schema.columns where table_schema='public' and table_name='knowledge_evolution_articles' and column_name='external_id'),
          'category_key', exists (select 1 from information_schema.columns where table_schema='public' and table_name='knowledge_evolution_articles' and column_name='category_key'),
          'audiences', exists (select 1 from information_schema.columns where table_schema='public' and table_name='knowledge_evolution_articles' and column_name='audiences')
        )
      ),
      'faq_preservation', jsonb_build_object(
        'total', (select count(*)::int from public.tenant_public_companion_faq_items),
        'baseline_unonight_expected', 6451
      ),
      'sealed_verify_deferred_until_postflight', true,
      'sealed_verify_sha256', '${EXPECT.verify}'
    ) as verify`,
  );
  const pre = Array.isArray(preVerify) ? preVerify[0]?.verify ?? preVerify[0] : preVerify;
  const faqBefore = pre?.faq_preservation?.total ?? null;
  rec("PREFLIGHT_VERIFY", "PASS", JSON.stringify(pre));
  if (faqBefore !== FAQ_BASELINE) {
    throw new Error(`FAQ baseline unexpected: ${faqBefore} (expected ${FAQ_BASELINE})`);
  }
  rec("FAQ_BASELINE", "PASS", String(faqBefore));

  await execSql(PRODUCTION, fs.readFileSync(path.join(ROOT, APPLY_REL), "utf8"));
  rec("APPLY", "PASS", APPLY_REL);

  const postVerify = await execSql(
    PRODUCTION,
    fs.readFileSync(path.join(ROOT, VERIFY_REL), "utf8"),
  );
  const post = Array.isArray(postVerify) ? postVerify[0]?.verify ?? postVerify[0] : postVerify;
  const faqAfter = post?.faq_preservation?.total ?? null;

  if (!post?.has_platform_knowledge_categories) throw new Error("categories missing");
  if (!post?.has_import_rpc) throw new Error("import rpc missing");
  if (!post?.duplicate_index_present) throw new Error("duplicate index missing");
  for (const col of [
    "external_id",
    "category_key",
    "subcategory_key",
    "locale",
    "ownership_scope",
    "audiences",
  ]) {
    if (!post?.ke_columns?.[col]) throw new Error(`ke column missing: ${col}`);
  }
  if (faqAfter !== FAQ_BASELINE) {
    throw new Error(`FAQ mutated ${faqBefore} → ${faqAfter}`);
  }
  rec("POSTFLIGHT_VERIFY", "PASS", JSON.stringify(post));
  rec("FAQ_PRESERVED_6451", "PASS", String(faqAfter));

  const cats = await execSql(
    PRODUCTION,
    `select jsonb_build_object(
      'total', count(*)::int,
      'roots', count(*) filter (where parent_key is null and archived_at is null)::int,
      'subs', count(*) filter (where parent_key is not null and archived_at is null)::int,
      'keys', coalesce(jsonb_agg(category_key order by sort_order, category_key), '[]'::jsonb)
    ) as c
    from public.platform_knowledge_categories`,
  );
  const c = Array.isArray(cats) ? cats[0]?.c : cats;
  if (!(c?.roots >= 9) || !(c?.subs >= 6)) throw new Error(`category counts ${JSON.stringify(c)}`);
  rec("CATEGORY_TREE", "PASS", JSON.stringify(c));

  const acl = await execSql(
    PRODUCTION,
    `select jsonb_build_object(
      'table_revoked_from_anon', not has_table_privilege('anon', 'public.platform_knowledge_categories', 'SELECT'),
      'table_revoked_from_authenticated_select', not has_table_privilege('authenticated', 'public.platform_knowledge_categories', 'SELECT'),
      'import_grant_authenticated', has_function_privilege('authenticated', 'public.import_platform_knowledge_draft(jsonb)', 'EXECUTE'),
      'import_denied_anon', not has_function_privilege('anon', 'public.import_platform_knowledge_draft(jsonb)', 'EXECUTE'),
      'list_grant_authenticated', has_function_privilege('authenticated', 'public.list_platform_knowledge_categories(boolean)', 'EXECUTE'),
      'upsert_grant_authenticated', has_function_privilege('authenticated', 'public.upsert_platform_knowledge_category(text,text,text,integer)', 'EXECUTE'),
      'helper_denied_authenticated', not has_function_privilege('authenticated', 'public._pkci_require_platform_admin()', 'EXECUTE'),
      'ownership_chk', exists (
        select 1 from pg_constraint where conname = 'knowledge_evolution_articles_ownership_chk'
      ),
      'external_locale_uidx', exists (
        select 1 from pg_indexes
        where schemaname='public' and indexname='knowledge_evolution_articles_external_locale_uidx'
      )
    ) as a`,
  );
  const a = Array.isArray(acl) ? acl[0]?.a : acl;
  for (const [k, v] of Object.entries(a || {})) {
    if (v !== true) throw new Error(`ACL fail ${k}=${v}`);
  }
  rec("ACCESS_CONTROLS", "PASS", JSON.stringify(a));

  const identity = await execSql(
    PRODUCTION,
    `select jsonb_build_object(
      'import_returns_draft_only', (
        select pg_get_functiondef('public.import_platform_knowledge_draft(jsonb)'::regprocedure)
          like '%''draft''%'
      ),
      'import_sets_aipify_internal', (
        select pg_get_functiondef('public.import_platform_knowledge_draft(jsonb)'::regprocedure)
          like '%aipify_internal%'
      ),
      'import_persists_audiences', (
        select pg_get_functiondef('public.import_platform_knowledge_draft(jsonb)'::regprocedure)
          like '%audiences%'
      ),
      'import_requires_platform_admin', (
        select pg_get_functiondef('public.import_platform_knowledge_draft(jsonb)'::regprocedure)
          like '%_pkci_require_platform_admin%'
      )
    ) as i`,
  );
  const i = Array.isArray(identity) ? identity[0]?.i : identity;
  for (const [k, v] of Object.entries(i || {})) {
    if (v !== true) throw new Error(`contract fail ${k}=${v}`);
  }
  rec("IMPORT_CONTRACT", "PASS", JSON.stringify(i));
  rec("AUTHENTICATED_ACTOR_E2E", "OUTSTANDING", "no browser/session evidence in this task");
  rec("BULK_PUBLICATION", "NO", "unchanged");

  const out = {
    token: TOKEN,
    target: PRODUCTION,
    immutable_commit: EXPECT.commit,
    sha256: EXPECT,
    faq_baseline: faqBefore,
    faq_final: faqAfter,
    categories: c,
    access_controls: a,
    import_contract: i,
    results,
    constraints: {
      BULK_PUBLICATION: "NO",
      PRODUCTION_FIXTURES: "NO",
      UNONIGHT_MUTATION: "NO",
      PAID_AI_CALLS: "NO",
      GLOBAL_ANALYTICS: "NOT_STARTED",
      AUTOMATIC_ROLLBACK: "NO",
      NO_STAGING_REPLAY: true,
      NO_SYNTHETIC_CSV: true,
    },
    finished_at: new Date().toISOString(),
  };
  const outPath = path.join(
    ROOT,
    "docs/platform/AIPIFY_PLATFORM_KNOWLEDGE_CATEGORY_IDENTITY_PRODUCTION_EXECUTE_LAST.json",
  );
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
  console.log(`\nWROTE ${outPath}`);
}

main().catch((err) => {
  console.error("FATAL", err);
  process.exit(1);
});
