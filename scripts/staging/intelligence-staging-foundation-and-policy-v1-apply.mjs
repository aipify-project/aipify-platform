#!/usr/bin/env node
/**
 * YES_PLATFORM_INTELLIGENCE_STAGING_FOUNDATION_AND_POLICY_CORE_V1_AUEDUGIH
 * Staging ONLY. Applies foundation migrations A1–A5 then sealed policy B1.
 * Production FORBIDDEN. Do not run without exact owner YES.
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
const YES =
  "YES_PLATFORM_INTELLIGENCE_STAGING_FOUNDATION_AND_POLICY_CORE_V1_AUEDUGIH";

const STEPS = [
  {
    id: "A1_SELF_LEARNING",
    rel: "supabase/migrations/20260610280000_self_learning_foundation.sql",
    sha: "9b99908b009294d38a791e9299c84cde8a60db7e28670ed8f070ca9e5bf0f043",
    version: "20260610280000",
    require: { tables: ["ai_patterns"] },
  },
  {
    id: "A2_INTELLIGENCE_PHASE12",
    rel: "supabase/migrations/20260610310000_intelligence_engine_phase12.sql",
    sha: "36a59fc3676483d730b48ef9ab59faab43d722712c76e161aaa2cb1195e95379",
    version: "20260610310000",
    require: {
      tables: ["intelligence_patterns", "intelligence_reviews", "global_patterns"],
    },
  },
  {
    id: "A3_PRESENCE_PHASE13",
    rel: "supabase/migrations/20260610320000_presence_system_phase13.sql",
    sha: "a1d60355e57da188711b0fa520e7b6f46e7bdd50df613607170bac7f76edfb4c",
    version: "20260610320000",
    require: {
      tables: ["presence_events", "presence_settings"],
      funcs: ["record_presence_event"],
    },
  },
  {
    id: "A4_INTELLIGENCE_PHASE14",
    rel: "supabase/migrations/20260610330000_intelligence_ux_phase14.sql",
    sha: "4b17e162424eaad61af3793ba8620b1bc7b7c7b88596209257fc9a45b6349ede",
    version: "20260610330000",
    require: { funcs: ["review_intelligence_pattern"] },
  },
  {
    id: "A5_LEARNING_PHASE29",
    rel: "supabase/migrations/20260611700000_learning_engine_phase29.sql",
    sha: "9d70e0e57a3999ff36efd2e9cd1bae24ae828c781121767a1feb6516257bcd46",
    version: "20260611700000",
    require: { tables: ["customer_learning_settings"] },
  },
];

const POLICY = {
  id: "B1_POLICY_CORE",
  rel: "docs/platform/sql-candidates/intelligence_policy_enforcement_core_v1.sql",
  sha: "843946cb0878c521ed165f927d94b8648cd8825f098ffbb9eb03a0687616e249",
};
const RECOVERY_REL =
  "docs/platform/sql-candidates/intelligence_staging_foundation_and_policy_v1_RECOVERY.sql";
const CAPTURE_REL =
  "docs/platform/AIPIFY_INTELLIGENCE_STAGING_FOUNDATION_AND_POLICY_V1_PREAPPLY_CAPTURE.text";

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

function expectError(promiseFactory, needle) {
  return promiseFactory().then(
    () => {
      throw new Error(`Expected error containing ${needle}`);
    },
    (err) => {
      const msg = String(err?.message ?? err);
      if (!msg.toLowerCase().includes(needle.toLowerCase())) {
        throw new Error(`Expected ${needle} in error, got: ${msg.slice(0, 800)}`);
      }
      return msg.slice(0, 400);
    },
  );
}

async function foundationProbe() {
  const rows = await execSql(
    STAGING,
    `select json_build_object(
      'ai_patterns', to_regclass('public.ai_patterns') is not null,
      'intelligence_patterns', to_regclass('public.intelligence_patterns') is not null,
      'intelligence_reviews', to_regclass('public.intelligence_reviews') is not null,
      'global_patterns', to_regclass('public.global_patterns') is not null,
      'customer_learning_settings', to_regclass('public.customer_learning_settings') is not null,
      'presence_events', to_regclass('public.presence_events') is not null,
      'presence_settings', to_regclass('public.presence_settings') is not null,
      'record_presence_event', exists(
        select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'record_presence_event'
      ),
      'upsert_intelligence_pattern', exists(
        select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'upsert_intelligence_pattern'
      ),
      'review_intelligence_pattern', exists(
        select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'review_intelligence_pattern'
      )
    ) as probe;`,
  );
  return Array.isArray(rows) && rows[0]?.probe ? rows[0].probe : rows;
}

function symbolsSatisfied(probe, require) {
  for (const t of require.tables || []) {
    if (!probe[t]) return false;
  }
  for (const f of require.funcs || []) {
    if (!probe[f]) return false;
  }
  return true;
}

async function recordMigrationVersion(version) {
  await execSql(
    STAGING,
    `insert into supabase_migrations.schema_migrations (version)
     select '${version}'
     where not exists (
       select 1 from supabase_migrations.schema_migrations where version = '${version}'
     );`,
  );
}

async function main() {
  const yesArg = process.env.AIPIFY_STAGING_YES_TOKEN || process.argv[2] || "";
  console.log(`Foundation+Policy Staging apply → ${STAGING}`);
  console.log(`Required YES=${YES}`);
  if (yesArg !== YES) {
    throw new Error(
      `Refusing apply without exact YES token. Pass ${YES} as argv[2] or AIPIFY_STAGING_YES_TOKEN.`,
    );
  }
  rec("YES_TOKEN", "PASS", YES);
  rec("TARGET_REF", "PASS", STAGING);
  rec(
    "RECOVERY_PATH",
    "PASS",
    `${RECOVERY_REL} + policy ROLLBACK aa61ef31…; no DELETE of foundation tables`,
  );

  for (const step of STEPS) {
    const actual = sha(step.rel);
    if (actual !== step.sha) throw new Error(`${step.id} SHA mismatch actual=${actual}`);
    rec(`SHA_${step.id}`, "PASS", step.sha);
  }
  const policySha = sha(POLICY.rel);
  if (policySha !== POLICY.sha) throw new Error(`Policy SHA mismatch actual=${policySha}`);
  rec("SHA_B1_POLICY", "PASS", POLICY.sha);
  rec("SHA_RECOVERY", "PASS", sha(RECOVERY_REL));

  const captureSql = `
select json_build_object(
  'project', current_database(),
  'captured_at', now(),
  'tables', json_build_object(
    'ai_patterns', to_regclass('public.ai_patterns')::text,
    'intelligence_patterns', to_regclass('public.intelligence_patterns')::text,
    'intelligence_reviews', to_regclass('public.intelligence_reviews')::text,
    'global_patterns', to_regclass('public.global_patterns')::text,
    'customer_learning_settings', to_regclass('public.customer_learning_settings')::text,
    'presence_events', to_regclass('public.presence_events')::text,
    'presence_settings', to_regclass('public.presence_settings')::text
  ),
  'functions', coalesce((
    select json_agg(json_build_object(
      'name', p.proname,
      'identity', p.oid::regprocedure::text,
      'owner', pg_get_userbyid(p.proowner),
      'security_definer', p.prosecdef,
      'acl', coalesce(p.proacl::text, ''),
      'definition', pg_get_functiondef(p.oid)
    ) order by p.proname, p.oid)
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'upsert_intelligence_pattern',
        'review_intelligence_pattern',
        'record_presence_event',
        'get_intelligence_policy_enforcement_status',
        '_intelligence_text_has_forbidden_content'
      )
  ), '[]'::json)
) as capture;`;
  const captureRows = await execSql(STAGING, captureSql);
  const capture =
    Array.isArray(captureRows) && captureRows[0]?.capture
      ? captureRows[0].capture
      : captureRows;
  fs.writeFileSync(
    path.join(ROOT, CAPTURE_REL),
    [
      "AIPIFY_INTELLIGENCE_STAGING_FOUNDATION_AND_POLICY_V1_PREAPPLY_CAPTURE",
      `project_ref=${STAGING}`,
      `captured_at=${new Date().toISOString()}`,
      `yes=${YES}`,
      "",
      JSON.stringify(capture, null, 2),
      "",
    ].join("\n"),
  );
  rec("PREAPPLY_CAPTURE", "PASS", CAPTURE_REL);

  for (const step of STEPS) {
    const probe = await foundationProbe();
    if (symbolsSatisfied(probe, step.require)) {
      rec(step.id, "PASS", "skip — symbols already present");
      continue;
    }
    const sql = fs.readFileSync(path.join(ROOT, step.rel), "utf8");
    await execSql(STAGING, sql);
    await recordMigrationVersion(step.version);
    const after = await foundationProbe();
    if (!symbolsSatisfied(after, step.require)) {
      throw new Error(`${step.id} applied but required symbols still missing`);
    }
    rec(step.id, "PASS", `applied bytes=${sql.length}`);
  }

  const policySql = fs.readFileSync(path.join(ROOT, POLICY.rel), "utf8");
  await execSql(STAGING, policySql);
  rec(POLICY.id, "PASS", `applied bytes=${policySql.length}`);

  try {
    await execSql(STAGING, "NOTIFY pgrst, 'reload schema';");
    rec("POSTGREST_RELOAD", "PASS", "notified");
  } catch (e) {
    rec("POSTGREST_RELOAD", "PASS", `best_effort ${String(e.message || e).slice(0, 120)}`);
  }

  const err1 = await expectError(
    () =>
      execSql(
        STAGING,
        `select public.upsert_intelligence_pattern(
          'policy_probe_title_${Date.now()}', 'support', 'customer', 'triage', 50, 'medium', null, null
        );`,
      ),
    "tenant_id_required_for_scoped_environment",
  );
  rec("POST_UPSERT_CUSTOMER_NO_TENANT", "PASS", err1.slice(0, 160));

  const fakeTenant = "00000000-0000-4000-8000-000000000099";
  const err2 = await expectError(
    () =>
      execSql(
        STAGING,
        `select public.upsert_intelligence_pattern(
          'policy_probe_enterprise_${Date.now()}', 'support', 'enterprise', 'triage', 50, 'medium',
          '${fakeTenant}'::uuid, null
        );`,
      ),
    "unknown_learning_consent_fail_closed",
  );
  rec("POST_UPSERT_ENTERPRISE_NO_SETTINGS", "PASS", err2.slice(0, 160));

  const err3 = await expectError(
    () =>
      execSql(
        STAGING,
        `select public.review_intelligence_pattern(
          '00000000-0000-4000-8000-000000000001'::uuid, 'approve_global', 'probe'
        );`,
      ),
    "Not authorized",
  );
  rec("POST_REVIEW_NO_ADMIN", "PASS", err3.slice(0, 160));

  const err4 = await expectError(
    () => execSql(STAGING, `select public.get_intelligence_policy_enforcement_status();`),
    "Not authorized",
  );
  rec("POST_STATUS_NO_ADMIN", "PASS", err4.slice(0, 160));

  const helper = await execSql(
    STAGING,
    `select count(*)::int as n from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
     where n.nspname='public' and p.proname='_intelligence_text_has_forbidden_content';`,
  );
  const n = Array.isArray(helper) ? Number(helper[0]?.n ?? 0) : 0;
  if (n < 1) throw new Error("policy helper missing after apply");
  rec("POST_HELPER_EXISTS", "PASS", `n=${n}`);

  const fail = results.filter((r) => r.status === "FAIL");
  if (fail.length) {
    console.error(JSON.stringify(results, null, 2));
    process.exit(1);
  }
  console.log("PASS ALL_STAGING_FOUNDATION_AND_POLICY");
  console.log(JSON.stringify(results, null, 2));
}

main().catch((e) => {
  console.error("FAIL", e.message || e);
  process.exit(1);
});
