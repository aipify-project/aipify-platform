/**
 * YES_PLATFORM_KOMPIS_ANSWER_FEEDBACK_PRODUCTION_V1
 * Production ONLY qbcqoixhrvhnuwphefvw · Staging FORBIDDEN for this runner
 * Apply once → sealed verify → functional positive/negative matrix (real platform_admins).
 * No synthetic fixtures · No rollback · No replay · No website/companion chain writes.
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
const IMMUTABLE = "f54f093b6e11eae524f4c1fd7fa678372c3d8c7f";
const YES_TOKEN = "YES_PLATFORM_KOMPIS_ANSWER_FEEDBACK_PRODUCTION_V1";

const FORWARD_REL =
  "docs/platform/sql-candidates/20261206020000_platform_kompis_answer_feedback_v1.sql";
const ROLLBACK_REL =
  "docs/platform/sql-candidates/20261206020000_platform_kompis_answer_feedback_v1_rollback.sql";
const VERIFY_REL =
  "docs/platform/sql-candidates/20261206020000_platform_kompis_answer_feedback_v1_verify.sql";

const EXPECT = {
  forward: "c91045a8d1fe092ea2724880a6f572b26c0adfce43d9ec54a2882846661c1cc0",
  rollback: "2d72c01882ca687a87c3b29a01baadcf5454f5eeeb0a4c89849812b8fcea10f5",
  verify: "525ed865f3b479d78e51bb8f41ffb9265a1be5f079d5e614669feda33466572d",
};

const results = [];
const blockers = [];
function rec(id, status, detail = "") {
  results.push({ id, status, detail });
  console.log(`${status} ${id}${detail ? ` — ${detail}` : ""}`);
}
function block(msg) {
  blockers.push(msg);
  console.error(`BLOCKER — ${msg}`);
}
function sqlLit(v) {
  return String(v).replace(/'/g, "''");
}
function first(out) {
  return Array.isArray(out) ? out[0] : out;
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

async function execSql(ref, query) {
  if (ref !== PRODUCTION) throw new Error(`Refusing non-production ${ref}`);
  if (ref === STAGING) throw new Error("Staging forbidden in Production runner");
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

function withClaims(authId, selectExpr) {
  return `
select ${selectExpr}
from (
  select
    set_config('request.jwt.claim.sub', '${sqlLit(authId)}', true),
    set_config('request.jwt.claim.role', 'authenticated', true),
    set_config('request.jwt.claims', '{"sub":"${sqlLit(authId)}","role":"authenticated"}', true)
) claims`;
}

async function main() {
  console.log(`\n${YES_TOKEN} → ${PRODUCTION} (Staging FORBIDDEN in this runner)\n`);

  if (PRODUCTION === STAGING) {
    block("Production ref equals Staging");
    process.exit(2);
  }

  for (const [key, rel] of [
    ["forward", FORWARD_REL],
    ["rollback", ROLLBACK_REL],
    ["verify", VERIFY_REL],
  ]) {
    const got = sha(rel);
    if (got !== EXPECT[key]) {
      block(`HASH_MISMATCH ${key}: expected ${EXPECT[key]} got ${got}`);
      process.exit(2);
    }
    rec(`HASH_${key.toUpperCase()}`, "PASS", got.slice(0, 16));
  }

  try {
    const show = execSync(`git show ${IMMUTABLE}:${FORWARD_REL}`, { encoding: "utf8", cwd: ROOT });
    const immutableSha = createHash("sha256").update(show).digest("hex");
    if (immutableSha !== EXPECT.forward) {
      block(`IMMUTABLE_FORWARD_MISMATCH at ${IMMUTABLE}`);
      process.exit(2);
    }
    rec("IMMUTABLE_COMMIT", "PASS", IMMUTABLE);
  } catch (e) {
    block(`Cannot read immutable commit artifacts: ${e.message}`);
    process.exit(2);
  }

  const projects = await fetch("https://api.supabase.com/v1/projects", {
    headers: { Authorization: `Bearer ${getToken()}` },
  }).then((r) => r.json());
  const prod = (projects || []).find((p) => p.id === PRODUCTION || p.ref === PRODUCTION);
  if (!prod) {
    block(`Production project ${PRODUCTION} not visible`);
    process.exit(2);
  }
  rec("TARGET_PROJECT", "PASS", `${PRODUCTION} name=${prod.name || "?"}`);

  const pre = first(
    await execSql(
      PRODUCTION,
      `select to_regclass('public.platform_kompis_answer_feedback') as table_regclass,
              exists (
                select 1 from pg_proc p
                join pg_namespace n on n.oid = p.pronamespace
                where n.nspname = 'public' and p.proname = 'record_platform_kompis_answer_feedback'
              ) as rpc_exists;`,
    ),
  );

  const already =
    String(pre?.table_regclass || "").includes("platform_kompis_answer_feedback") ||
    Boolean(pre?.rpc_exists);

  if (already) {
    rec("APPLY", "SKIP_ALREADY_PRESENT", JSON.stringify(pre));
  } else {
    const forwardSql = fs.readFileSync(path.join(ROOT, FORWARD_REL), "utf8");
    await execSql(PRODUCTION, forwardSql);
    rec("APPLY", "PASS", "forward applied once");
    try {
      await execSql(PRODUCTION, "NOTIFY pgrst, 'reload schema'");
      rec("POSTGREST_RELOAD", "PASS");
    } catch (e) {
      rec("POSTGREST_RELOAD", "WARN", String(e.message || e).slice(0, 120));
    }
  }

  const verifyOut = first(await execSql(PRODUCTION, fs.readFileSync(path.join(ROOT, VERIFY_REL), "utf8")));
  const tableOk = String(verifyOut?.table_regclass || "").includes("platform_kompis_answer_feedback");
  const rpcOk = verifyOut?.rpc_exists === true;
  if (!tableOk || !rpcOk) block(`VERIFY_FAIL ${JSON.stringify(verifyOut)}`);
  else rec("SEALED_VERIFY", "PASS", JSON.stringify(verifyOut));

  const companion = first(
    await execSql(
      PRODUCTION,
      `select exists (
         select 1 from pg_proc p
         join pg_namespace n on n.oid = p.pronamespace
         where n.nspname='public' and p.proname='record_companion_answer_feedback'
       ) as companion_rpc_exists,
       to_regclass('public.app_kompis_answer_feedback') as app_parallel,
       to_regclass('public.website_kompis_answer_feedback') as website_table;`,
    ),
  );
  if (companion?.companion_rpc_exists === true) rec("APP_COMPANION_RPC_READONLY", "PASS");
  else rec("APP_COMPANION_RPC_READONLY", "WARN", "companion RPC missing on Production");
  if (companion?.app_parallel == null) rec("NO_PARALLEL_APP_TABLE", "PASS");
  else block("Parallel app_kompis_answer_feedback exists");
  rec(
    "WEBSITE_FEEDBACK_TABLE_READONLY",
    companion?.website_table ? "PASS" : "WARN",
    `regclass=${companion?.website_table ?? "null"} (untouched by this apply)`,
  );

  const rpcDef = first(
    await execSql(
      PRODUCTION,
      `select pg_get_functiondef('public.record_platform_kompis_answer_feedback(text,text,text,text,text,text)'::regprocedure) as rpc_def;`,
    ),
  );
  if (/website_kompis_answer_feedback|companion_answer_feedback/i.test(String(rpcDef?.rpc_def || ""))) {
    block("RPC body references website/companion feedback tables");
  } else {
    rec("NO_CHAIN_WRITE", "PASS");
  }

  const admins = await execSql(
    PRODUCTION,
    `select auth_user_id::text as auth_user_id, role::text as role
     from public.platform_admins
     order by case when role::text = 'super_admin' then 0 else 1 end, created_at nulls last
     limit 5;`,
  );
  const adminList = Array.isArray(admins) ? admins : [];
  const adminA = adminList.find((a) => a.role === "super_admin") || adminList[0];
  const adminB = adminList.find((a) => a.auth_user_id !== adminA?.auth_user_id) || null;
  if (!adminA?.auth_user_id) block("No platform_admins on Production");
  else rec("ADMIN_A", "PASS", `${adminA.role}:${adminA.auth_user_id}`);
  if (adminB?.auth_user_id) rec("ADMIN_B", "PASS", `${adminB.role}:${adminB.auth_user_id}`);
  else rec("ADMIN_B", "WARN", "single platform admin");

  const msgPos = `pkf-prod-pos-${Date.now()}`;
  const msgNeg = `pkf-prod-neg-${Date.now()}`;
  const msgDup = `pkf-prod-dup-${Date.now()}`;

  if (adminA?.auth_user_id && tableOk && rpcOk) {
    try {
      await execSql(
        PRODUCTION,
        `select public.record_platform_kompis_answer_feedback('platform','en','${sqlLit(msgPos)}','helpful',null,'/platform/test');`,
      );
      block("UNAUTH_CALL should raise Not authorized");
    } catch (e) {
      if (/Not authorized|not authorized/i.test(String(e.message || e))) rec("UNAUTH_DENIED", "PASS");
      else block(`UNAUTH unexpected: ${String(e.message || e).slice(0, 200)}`);
    }

    const pos = first(
      await execSql(
        PRODUCTION,
        withClaims(
          adminA.auth_user_id,
          `public.record_platform_kompis_answer_feedback('platform','no','${sqlLit(msgPos)}','helpful',null,'/platform/sellers') as result`,
        ),
      ),
    );
    const posResult = typeof pos?.result === "string" ? JSON.parse(pos.result) : pos?.result;
    if (posResult?.ok && posResult?.recorded && posResult?.persistence === "enabled") {
      rec("POSITIVE_PERSIST", "PASS", JSON.stringify(posResult));
    } else block(`POSITIVE_PERSIST fail ${JSON.stringify(pos)}`);

    const neg = first(
      await execSql(
        PRODUCTION,
        withClaims(
          adminA.auth_user_id,
          `public.record_platform_kompis_answer_feedback('platform','en','${sqlLit(msgNeg)}','not_helpful','incorrect','/platform/operations') as result`,
        ),
      ),
    );
    const negResult = typeof neg?.result === "string" ? JSON.parse(neg.result) : neg?.result;
    if (negResult?.ok && negResult?.recorded) rec("NEGATIVE_PERSIST", "PASS", JSON.stringify(negResult));
    else block(`NEGATIVE_PERSIST fail ${JSON.stringify(neg)}`);

    await execSql(
      PRODUCTION,
      withClaims(
        adminA.auth_user_id,
        `public.record_platform_kompis_answer_feedback('platform','en','${sqlLit(msgDup)}','helpful',null,'/platform/a') as result`,
      ),
    );
    await execSql(
      PRODUCTION,
      withClaims(
        adminA.auth_user_id,
        `public.record_platform_kompis_answer_feedback('platform','en','${sqlLit(msgDup)}','not_helpful','incomplete','/platform/b') as result`,
      ),
    );
    const dupCount = first(
      await execSql(
        PRODUCTION,
        `select count(*)::int as c, max(feedback_type) as feedback_type, max(negative_reason) as negative_reason
         from public.platform_kompis_answer_feedback
         where message_id = '${sqlLit(msgDup)}' and actor_auth_user_id = '${sqlLit(adminA.auth_user_id)}'::uuid;`,
      ),
    );
    if (Number(dupCount?.c) === 1 && dupCount?.feedback_type === "not_helpful") {
      rec("DUPLICATE_UPSERT", "PASS", JSON.stringify(dupCount));
    } else block(`DUPLICATE_UPSERT fail ${JSON.stringify(dupCount)}`);

    if (adminB?.auth_user_id) {
      await execSql(
        PRODUCTION,
        withClaims(
          adminB.auth_user_id,
          `public.record_platform_kompis_answer_feedback('platform','en','${sqlLit(msgPos)}','not_helpful','outdated','/platform/sellers') as result`,
        ),
      );
      const counts = first(
        await execSql(
          PRODUCTION,
          `select
             count(*) filter (where actor_auth_user_id = '${sqlLit(adminA.auth_user_id)}'::uuid)::int as a_rows,
             count(*) filter (where actor_auth_user_id = '${sqlLit(adminB.auth_user_id)}'::uuid)::int as b_rows
           from public.platform_kompis_answer_feedback where message_id = '${sqlLit(msgPos)}';`,
        ),
      );
      const aStill = first(
        await execSql(
          PRODUCTION,
          `select feedback_type from public.platform_kompis_answer_feedback
           where message_id='${sqlLit(msgPos)}' and actor_auth_user_id='${sqlLit(adminA.auth_user_id)}'::uuid;`,
        ),
      );
      if (Number(counts?.a_rows) === 1 && Number(counts?.b_rows) === 1 && aStill?.feedback_type === "helpful") {
        rec("ACTOR_ISOLATION", "PASS", JSON.stringify(counts));
      } else block(`ACTOR_ISOLATION fail ${JSON.stringify({ counts, aStill })}`);
    }

    const assoc = first(
      await execSql(
        PRODUCTION,
        `select count(distinct message_id)::int as distinct_messages
         from public.platform_kompis_answer_feedback
         where message_id in ('${sqlLit(msgPos)}','${sqlLit(msgNeg)}','${sqlLit(msgDup)}');`,
      ),
    );
    if (Number(assoc?.distinct_messages) === 3) rec("ANSWER_ASSOCIATION", "PASS", JSON.stringify(assoc));
    else block(`ANSWER_ASSOCIATION fail ${JSON.stringify(assoc)}`);

    await execSql(
      PRODUCTION,
      `delete from public.platform_kompis_answer_feedback
       where message_id in ('${sqlLit(msgPos)}','${sqlLit(msgNeg)}','${sqlLit(msgDup)}');`,
    );
    rec("TEST_CLEANUP", "PASS");
  }

  const failed = blockers.length > 0;
  const summary = {
    token: YES_TOKEN,
    environment: "PRODUCTION_ONLY",
    target: PRODUCTION,
    staging: "NOT_TOUCHED_BY_THIS_RUNNER",
    immutable_commit: IMMUTABLE,
    hashes: EXPECT,
    apply: already ? "SKIP_ALREADY_PRESENT" : "APPLIED_ONCE",
    functional: failed ? "FAIL" : "PASS",
    blockers,
    results,
  };
  console.log("\n=== SUMMARY ===");
  console.log(JSON.stringify(summary, null, 2));
  if (failed) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
