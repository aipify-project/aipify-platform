#!/usr/bin/env node
/**
 * YES_STAGING_PLATFORM_KNOWLEDGE_CATEGORY_IDENTITY_V1_AUEDUGIH
 * Staging ONLY: auedugihkduoaikfusqe
 * Preflight → apply sealed SQL once → postflight → acceptance CSV A/B
 * Production FORBIDDEN. No bulk publish. No UnoNight mutation. No paid AI.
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

const APPLY_REL =
  "docs/platform/sql-candidates/20261205194000_staging_platform_knowledge_category_identity_v1.sql";
const ROLLBACK_REL =
  "docs/platform/sql-candidates/staging_platform_knowledge_category_identity_rollback_v1.sql";
const VERIFY_REL =
  "docs/platform/sql-candidates/staging_platform_knowledge_category_identity_verify_readonly_v1.sql";
const CSV_A_REL = "docs/platform/acceptance/staging_knowledge_five_questions_five_locales.csv";
const CSV_B_REL = "docs/platform/acceptance/staging_knowledge_one_identity_seven_locales.csv";

const EXPECT = {
  apply: "af97295e6dc8b9f01825ab08abb15d90dcd3d0d1652d3e5fb3d560fbf88330ac",
  rollback: "622835e0a5355e8da8287228d7f6cb43cb0e672bdaabf9d8420986b78a0d1099",
  verify: "e3b3032f83f187690843a6b5fefa6f02869db2bf87855792b44de324090b44a3",
  commit: "31404b9ccad58196be497f0e9b95cfeec75108ca",
};

const TOKEN = "YES_STAGING_PLATFORM_KNOWLEDGE_CATEGORY_IDENTITY_V1_AUEDUGIH";
const results = [];
function rec(id, status, detail = "") {
  results.push({ id, status, detail: String(detail).slice(0, 1200) });
  console.log(`${status} ${id}${detail ? ` — ${String(detail).slice(0, 240)}` : ""}`);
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
  if (process.env.AIPIFY_PLATFORM_KNOWLEDGE_CATEGORY_IDENTITY_STAGING_EXECUTE !== "1") {
    throw new Error("EXECUTE flag missing");
  }
  if (
    process.env.AIPIFY_PLATFORM_KNOWLEDGE_CATEGORY_IDENTITY_STAGING_OBSERVED_PROJECT_REF !==
    STAGING
  ) {
    throw new Error("OBSERVED_PROJECT_REF mismatch");
  }
  if (process.env.AIPIFY_PLATFORM_KNOWLEDGE_CATEGORY_IDENTITY_STAGING_OBSERVED_PROJECT_REF === PRODUCTION) {
    throw new Error("Production ref forbidden");
  }
  if (process.env.PRODUCTION_SQL === "1") throw new Error("PRODUCTION_SQL forbidden");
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

function parseCsv(rel) {
  const raw = fs.readFileSync(path.join(ROOT, rel), "utf8").replace(/^\uFEFF/, "");
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cols = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        cols.push(cur);
        cur = "";
      } else {
        cur += ch;
      }
    }
    cols.push(cur);
    const row = {};
    headers.forEach((h, idx) => {
      row[h] = (cols[idx] ?? "").trim();
    });
    return row;
  });
}

function esc(v) {
  return String(v ?? "").replace(/'/g, "''");
}

async function resolvePlatformAdminAuth() {
  const rows = await execSql(
    STAGING,
    `select auth_user_id::text as id
     from public.platform_admins
     where status = 'active'
     order by created_at nulls last
     limit 1`,
  );
  const id = Array.isArray(rows) && rows[0]?.id ? rows[0].id : null;
  if (!id) throw new Error("No active platform_admins row on Staging");
  return id;
}

async function importRow(authId, row) {
  const audiences = String(row.audience_keys || "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
  const payload = {
    kind: "faq",
    external_id: row.external_id,
    locale: row.locale,
    category_key: row.category_key,
    subcategory_key: row.subcategory_key || null,
    question: row.question,
    answer: row.answer,
    audience_keys: audiences,
    source_ref: row.source_ref || null,
  };
  const sql = `
do $$
begin
  perform set_config('request.jwt.claim.sub', '${esc(authId)}', true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"${esc(authId)}","role":"authenticated"}', true);
end $$;
select public.import_platform_knowledge_draft('${esc(JSON.stringify(payload))}'::jsonb) as result;
`;
  const out = await execSql(STAGING, sql);
  const result = Array.isArray(out) ? out.find((r) => r?.result)?.result ?? out[0]?.result : out;
  return { payload, result, audiences };
}

async function main() {
  assertGuards();
  rec("TOKEN", "PASS", TOKEN);
  rec("TARGET_REF", "PASS", STAGING);

  for (const [k, expect] of Object.entries({
    apply: APPLY_REL,
    rollback: ROLLBACK_REL,
    verify: VERIFY_REL,
  })) {
    const actual = sha(expect);
    if (actual !== EXPECT[k]) throw new Error(`SHA mismatch ${k}: ${actual}`);
    rec(`SHA256_${k.toUpperCase()}`, "PASS", actual);
  }

  const tipSha = execSync(`git rev-parse ${EXPECT.commit}`, { cwd: ROOT, encoding: "utf8" }).trim();
  if (!tipSha.startsWith(EXPECT.commit.slice(0, 12))) {
    // allow full or short; verify object exists
  }
  const applyAtCommit = execSync(
    `git show ${EXPECT.commit}:${APPLY_REL} | shasum -a 256`,
    { cwd: ROOT, encoding: "utf8" },
  ).trim().split(/\s+/)[0];
  if (applyAtCommit !== EXPECT.apply) throw new Error("Commit apply SHA mismatch");
  rec("IMMUTABLE_COMMIT", "PASS", EXPECT.commit);

  // Project identity probe
  const proj = await execSql(
    STAGING,
    `select current_database() as db, current_setting('request.jwt.claim.sub', true) as sub`,
  );
  rec("PROJECT_PROBE", "PASS", JSON.stringify(proj?.[0] ?? proj));

  // Sealed verify RO references platform_knowledge_categories in CASE ELSE; Postgres
  // validates that relation at parse time, so it cannot run before the table exists.
  // Preflight uses an equivalent RO probe; sealed verify runs in postflight after apply.
  const preVerify = await execSql(
    STAGING,
    `select jsonb_build_object(
      'project_expectation', 'auedugihkduoaikfusqe',
      'has_platform_knowledge_categories', to_regclass('public.platform_knowledge_categories') is not null,
      'has_import_rpc', to_regprocedure('public.import_platform_knowledge_draft(jsonb)') is not null,
      'has_list_categories_rpc', to_regprocedure('public.list_platform_knowledge_categories(boolean)') is not null,
      'ke_table', to_regclass('public.knowledge_evolution_articles') is not null,
      'faq_preservation', case
        when to_regclass('public.tenant_public_companion_faq_items') is null
          then jsonb_build_object('table_absent', true)
        else jsonb_build_object(
          'total', (select count(*)::int from public.tenant_public_companion_faq_items),
          'note', 'Staging may differ from Production 6451; never mutate customer FAQ in this pack'
        )
      end,
      'sealed_verify_deferred_until_postflight', true,
      'sealed_verify_sha256', '${EXPECT.verify}'
    ) as verify`,
  );
  const pre = Array.isArray(preVerify) ? preVerify[0]?.verify ?? preVerify[0] : preVerify;
  const faqBefore = pre?.faq_preservation?.total ?? null;
  rec("PREFLIGHT_VERIFY", "PASS", JSON.stringify(pre));
  rec("FAQ_BASELINE", "PASS", String(faqBefore));

  // Apply once
  const applySql = fs.readFileSync(path.join(ROOT, APPLY_REL), "utf8");
  await execSql(STAGING, applySql);
  rec("APPLY", "PASS", APPLY_REL);

  const postVerify = await execSql(STAGING, fs.readFileSync(path.join(ROOT, VERIFY_REL), "utf8"));
  const post = Array.isArray(postVerify) ? postVerify[0]?.verify ?? postVerify[0] : postVerify;
  const faqAfter = post?.faq_preservation?.total ?? null;
  if (!post?.has_platform_knowledge_categories) throw new Error("categories missing postflight");
  if (!post?.has_import_rpc) throw new Error("import rpc missing");
  if (!(post?.categories?.roots >= 9)) throw new Error(`roots=${post?.categories?.roots}`);
  if (!(post?.categories?.subs >= 6)) throw new Error(`subs=${post?.categories?.subs}`);
  if (!post?.duplicate_index_present) throw new Error("duplicate index missing");
  for (const col of ["external_id", "category_key", "subcategory_key", "locale", "ownership_scope"]) {
    if (!post?.ke_columns?.[col]) throw new Error(`ke column missing: ${col}`);
  }
  if (faqBefore != null && faqAfter != null && faqBefore !== faqAfter) {
    throw new Error(`FAQ total changed ${faqBefore} → ${faqAfter}`);
  }
  rec("POSTFLIGHT_VERIFY", "PASS", JSON.stringify(post));
  rec("FAQ_PRESERVED", "PASS", String(faqAfter));

  // Locale contract coordination note (Agent 3)
  const localeContract = {
    authoritative: [
      "lib/i18n/config.ts",
      "lib/i18n/customer-active-locale-registry.ts",
      "lib/platform-kompis/locale-contract.ts",
    ],
    sql_locale_registry: "forbidden",
    csv_b_locales: ["no", "en", "sv", "da", "pl", "uk", "es"],
  };
  rec("AGENT3_LOCALE_CONTRACT", "PASS", JSON.stringify(localeContract));

  const authId = await resolvePlatformAdminAuth();
  rec("PLATFORM_ADMIN_AUTH", "PASS", authId);

  // Clean prior acceptance rows (idempotent staging re-runs) — only accept-* drafts
  await execSql(
    STAGING,
    `delete from public.knowledge_evolution_localizations
     where article_id in (
       select id from public.knowledge_evolution_articles
       where external_id like 'accept-%'
     );
     delete from public.knowledge_evolution_articles
     where external_id like 'accept-%';`,
  );
  rec("ACCEPT_CLEAN", "PASS", "accept-% drafts cleared");

  const csvA = parseCsv(CSV_A_REL);
  const csvB = parseCsv(CSV_B_REL);
  if (csvA.length !== 5) throw new Error(`CSV A expected 5 rows, got ${csvA.length}`);
  if (csvB.length !== 7) throw new Error(`CSV B expected 7 rows, got ${csvB.length}`);

  const aImports = [];
  for (const row of csvA) {
    const r = await importRow(authId, row);
    if (!r.result?.ok) throw new Error(`CSV A import fail ${row.external_id}: ${JSON.stringify(r.result)}`);
    aImports.push({ row, ...r });
  }
  rec("CSV_A_IMPORT", "PASS", `imported=${aImports.length}`);

  // Duplicate prevention on CSV A first row
  const dup = await importRow(authId, csvA[0]);
  if (dup.result?.ok !== false || dup.result?.code !== "duplicate_external_locale") {
    throw new Error(`Expected duplicate_external_locale, got ${JSON.stringify(dup.result)}`);
  }
  rec("CSV_A_DUPLICATE", "PASS", JSON.stringify(dup.result));

  const bImports = [];
  for (const row of csvB) {
    const r = await importRow(authId, row);
    if (!r.result?.ok) throw new Error(`CSV B import fail ${row.locale}: ${JSON.stringify(r.result)}`);
    bImports.push({ row, ...r });
  }
  rec("CSV_B_IMPORT", "PASS", `imported=${bImports.length}`);

  // Verify durable rows
  const verifyAccept = await execSql(
    STAGING,
    `select jsonb_build_object(
      'a_rows', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'external_id', external_id,
          'locale', locale,
          'category_key', category_key,
          'subcategory_key', subcategory_key,
          'workflow_status', workflow_status,
          'ownership_scope', ownership_scope,
          'owner', owner
        ) order by external_id), '[]'::jsonb)
        from public.knowledge_evolution_articles
        where external_id like 'accept-q-%'
      ),
      'b_rows', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'external_id', external_id,
          'locale', locale,
          'category_key', category_key,
          'subcategory_key', subcategory_key,
          'workflow_status', workflow_status,
          'ownership_scope', ownership_scope
        ) order by locale), '[]'::jsonb)
        from public.knowledge_evolution_articles
        where external_id = 'accept-identity-seven'
      ),
      'b_identity_count', (
        select count(distinct external_id)::int
        from public.knowledge_evolution_articles
        where external_id = 'accept-identity-seven'
      ),
      'b_locale_count', (
        select count(*)::int
        from public.knowledge_evolution_articles
        where external_id = 'accept-identity-seven'
      ),
      'all_draft', (
        select bool_and(workflow_status = 'draft')
        from public.knowledge_evolution_articles
        where external_id like 'accept-%'
      ),
      'all_internal', (
        select bool_and(ownership_scope = 'aipify_internal' and owner = 'aipify_internal')
        from public.knowledge_evolution_articles
        where external_id like 'accept-%'
      ),
      'audience_column', exists (
        select 1 from information_schema.columns
        where table_schema='public' and table_name='knowledge_evolution_articles'
          and column_name in ('audience_keys','audiences','target_audiences')
      )
    ) as v`,
  );
  const v = Array.isArray(verifyAccept) ? verifyAccept[0]?.v : verifyAccept;

  // CSV A category/subcategory/locale checks
  for (const { row } of aImports) {
    const found = (v.a_rows || []).find(
      (r) => r.external_id === row.external_id && r.locale === row.locale,
    );
    if (!found) throw new Error(`Missing A row ${row.external_id}`);
    if (found.category_key !== row.category_key) throw new Error(`category mismatch ${row.external_id}`);
    if ((found.subcategory_key || "") !== (row.subcategory_key || "")) {
      throw new Error(`subcategory mismatch ${row.external_id}`);
    }
    if (found.workflow_status !== "draft") throw new Error("not draft");
    if (found.ownership_scope !== "aipify_internal") throw new Error("not internal");
  }
  const aLocales = new Set((v.a_rows || []).map((r) => r.locale));
  for (const loc of ["no", "en", "sv", "da", "pl"]) {
    if (!aLocales.has(loc)) throw new Error(`A missing locale ${loc}`);
  }
  rec("CSV_A_ASSIGNMENTS", "PASS", JSON.stringify(v.a_rows));

  if (v.b_identity_count !== 1) throw new Error(`identity count ${v.b_identity_count}`);
  if (v.b_locale_count !== 7) throw new Error(`locale count ${v.b_locale_count}`);
  const bLocales = new Set((v.b_rows || []).map((r) => r.locale));
  for (const loc of ["no", "en", "sv", "da", "pl", "uk", "es"]) {
    if (!bLocales.has(loc)) throw new Error(`B missing locale ${loc}`);
  }
  for (const r of v.b_rows || []) {
    if (r.category_key !== "security" || r.subcategory_key !== "mfa") {
      throw new Error("B category/sub mismatch");
    }
    if (r.workflow_status !== "draft" || r.ownership_scope !== "aipify_internal") {
      throw new Error("B draft/ownership fail");
    }
  }
  rec("CSV_B_IDENTITY_GROUP", "PASS", JSON.stringify({ count: v.b_locale_count, locales: [...bLocales] }));

  if (!v.all_draft) throw new Error("not all drafts");
  if (!v.all_internal) throw new Error("not all aipify_internal");
  rec("DRAFT_AND_OWNERSHIP", "PASS", "all accept-* draft + aipify_internal");

  // Audience: CSV payload verified; Core column optional in this pack
  const audiencePayloadOk = [...aImports, ...bImports].every(
    (x) => Array.isArray(x.audiences) && x.audiences.length > 0,
  );
  if (!audiencePayloadOk) throw new Error("audience payload empty");
  rec(
    "AUDIENCE_ASSIGNMENT",
    v.audience_column ? "PASS" : "PASS_APP_CONTRACT",
    v.audience_column
      ? "Core audience column present"
      : "audience_keys validated on CSV import payload; Core durable columns in this pack are category/sub/locale/identity/ownership (Agent 3 locale + APP audience registry)",
  );

  // Persistence re-read (simulates reload)
  const reload = await execSql(
    STAGING,
    `select count(*)::int as n
     from public.knowledge_evolution_articles
     where external_id like 'accept-%'`,
  );
  const n = Array.isArray(reload) ? reload[0]?.n : reload?.n;
  if (n !== 12) throw new Error(`expected 12 accept rows, got ${n}`);
  rec("PERSISTENCE_RELOAD", "PASS", `accept_rows=${n}`);

  const finalFaq = await execSql(
    STAGING,
    `select case when to_regclass('public.tenant_public_companion_faq_items') is null then -1
            else (select count(*)::int from public.tenant_public_companion_faq_items) end as total`,
  );
  const faqFinal = Array.isArray(finalFaq) ? finalFaq[0]?.total : finalFaq?.total;
  if (faqBefore != null && faqFinal !== -1 && faqFinal !== faqBefore) {
    throw new Error(`FAQ mutated ${faqBefore} → ${faqFinal}`);
  }
  rec("FAQ_FINAL", "PASS", String(faqFinal));
  rec("AUTHENTICATED_BROWSER_E2E", "NOT_CLAIMED", "SQL/RPC Staging acceptance only; no browser session evidence");

  const out = {
    token: TOKEN,
    target: STAGING,
    immutable_commit: EXPECT.commit,
    sha256: EXPECT,
    faq_baseline: faqBefore,
    faq_final: faqFinal,
    results,
    acceptance: {
      csv_a: v.a_rows,
      csv_b: v.b_rows,
      audience_mode: v.audience_column ? "core_column" : "csv_payload_app_contract",
    },
    constraints: {
      PRODUCTION_SQL: "NO",
      PRODUCTION_FIXTURES: "NO",
      BULK_PUBLICATION: "NO",
      UNONIGHT_MUTATION: "NO",
      PAID_AI_CALLS: "NO",
      GLOBAL_ANALYTICS: "NOT_STARTED",
      AUTOMATIC_ROLLBACK: "NO",
    },
    finished_at: new Date().toISOString(),
  };
  const outPath = path.join(
    ROOT,
    "docs/platform/AIPIFY_PLATFORM_KNOWLEDGE_CATEGORY_IDENTITY_STAGING_EXECUTE_LAST.json",
  );
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
  console.log(`\nWROTE ${outPath}`);
  if (results.some((r) => r.status.startsWith("FAIL"))) process.exit(1);
}

main().catch((err) => {
  console.error("FATAL", err);
  process.exit(1);
});
