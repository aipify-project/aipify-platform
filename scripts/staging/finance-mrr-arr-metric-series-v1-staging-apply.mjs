#!/usr/bin/env node
/**
 * Owner YES: YES_STAGING_PLATFORM_FINANCE_MRR_ARR_METRIC_SERIES_V1_20261205
 * Target: auedugihkduoaikfusqe ONLY · PRODUCTION_SQL=NO
 * SQL artifact commit: fd1db14c6131a4345ef6ed98a75060e04fc237e9
 * AUTOMATIC_ROLLBACK=NO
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
const YES = "YES_STAGING_PLATFORM_FINANCE_MRR_ARR_METRIC_SERIES_V1_20261205";
const ARTIFACT = "fd1db14c6131a4345ef6ed98a75060e04fc237e9";

const FORWARD =
  "docs/platform/sql-candidates/20261205080000_staging_platform_finance_mrr_arr_metric_series_v1.sql";
const ROLLBACK =
  "docs/platform/sql-candidates/staging_platform_finance_mrr_arr_metric_series_rollback_v1.sql";
const VERIFY =
  "docs/platform/sql-candidates/staging_platform_finance_mrr_arr_metric_series_verify_readonly_v1.sql";

const EXPECT_FORWARD = "70848e70e40b618a14df1074648406659c3aa5109147c483004a9df7565c2f52";
const EXPECT_ROLLBACK = "6a75b812156a4730da07cd99543473b14d1a3819d4ee900e6a8c98ed8b229f9c";
const EXPECT_VERIFY = "a073ef0eea9e778d9e15351db546aa497a8c29f0c35647f8398efb7f03a4c793";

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

function shaFile(rel) {
  return createHash("sha256").update(fs.readFileSync(path.join(ROOT, rel))).digest("hex");
}

async function execSql(ref, query) {
  if (ref !== STAGING) throw new Error(`Refusing non-staging project ${ref}`);
  if (ref === PRODUCTION) throw new Error("Production forbidden");
  const token = getToken();
  if (!token) throw new Error("Missing SUPABASE_ACCESS_TOKEN / CLI token");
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

function assertYes() {
  const provided = process.env.AIPIFY_FINANCE_MRR_STAGING_YES?.trim();
  if (provided !== YES) {
    throw new Error(`Missing exact YES env AIPIFY_FINANCE_MRR_STAGING_YES=${YES}`);
  }
  if (process.env.AIPIFY_FINANCE_MRR_STAGING_EXECUTE !== "1") {
    throw new Error("Set AIPIFY_FINANCE_MRR_STAGING_EXECUTE=1 to run apply");
  }
}

assertYes();

const forwardSha = shaFile(FORWARD);
const rollbackSha = shaFile(ROLLBACK);
const verifySha = shaFile(VERIFY);
if (forwardSha !== EXPECT_FORWARD) throw new Error(`Forward SHA mismatch: ${forwardSha}`);
if (rollbackSha !== EXPECT_ROLLBACK) throw new Error(`Rollback SHA mismatch: ${rollbackSha}`);
if (verifySha !== EXPECT_VERIFY) throw new Error(`Verify SHA mismatch: ${verifySha}`);

const artifactSha = createHash("sha256")
  .update(execSync(`git show ${ARTIFACT}:${FORWARD}`, { cwd: ROOT, encoding: "buffer" }))
  .digest("hex");
if (artifactSha !== EXPECT_FORWARD) throw new Error(`Artifact blob SHA mismatch: ${artifactSha}`);

console.log(
  JSON.stringify({
    phase: "preflight_sha",
    target: STAGING,
    yes: YES,
    artifact: ARTIFACT,
    forwardSha,
    rollbackSha,
    verifySha,
    artifactSha,
  }),
);

const preflight = await execSql(
  STAGING,
  `
  select
    current_database() as db,
    to_regprocedure('public.is_platform_admin()') is not null as has_is_platform_admin,
    to_regclass('public.subscriptions') is not null as has_subscriptions,
    to_regclass('public.payment_events') is not null as has_payment_events,
    to_regclass('public.customers') is not null as has_customers,
    to_regclass('public.organizations') is not null as has_organizations,
    to_regclass('public.companies') is not null as has_companies,
    to_regprocedure('public.get_platform_finance_mrr_by_currency()') is not null as mrr_already,
    to_regprocedure('public.get_platform_finance_metric_series(text,date,date,text)') is not null as series_already
  `,
);
const pre = Array.isArray(preflight) ? preflight[0] : preflight;
if (!pre?.has_is_platform_admin) throw new Error("PREFLIGHT FAIL: is_platform_admin missing");
if (!pre?.has_subscriptions) throw new Error("PREFLIGHT FAIL: subscriptions missing");
if (!pre?.has_payment_events) throw new Error("PREFLIGHT FAIL: payment_events missing");
if (!pre?.has_customers || !pre?.has_organizations || !pre?.has_companies) {
  throw new Error("PREFLIGHT FAIL: customer/org/company chain missing");
}
console.log(JSON.stringify({ phase: "preflight_pass", pre }));

if (pre.mrr_already && pre.series_already) {
  console.log(JSON.stringify({ phase: "apply_skip", reason: "functions_already_present" }));
} else {
  const sql = fs.readFileSync(path.join(ROOT, FORWARD), "utf8");
  await execSql(STAGING, sql);
  console.log(JSON.stringify({ phase: "applied", bytes: sql.length, target: STAGING }));
  try {
    await execSql(STAGING, "NOTIFY pgrst, 'reload schema';");
  } catch {
    console.log(JSON.stringify({ phase: "notify_best_effort_skipped" }));
  }
}

const postflight = await execSql(
  STAGING,
  `
  select
    to_regprocedure('public.get_platform_finance_mrr_by_currency()') is not null as mrr_rpc_present,
    to_regprocedure('public.get_platform_finance_metric_series(text,date,date,text)') is not null as series_rpc_present,
    public._platform_finance_metrics_definition_version() as definition_version,
    has_function_privilege('anon', 'public.get_platform_finance_mrr_by_currency()', 'execute') as anon_mrr,
    has_function_privilege('anon', 'public.get_platform_finance_metric_series(text,date,date,text)', 'execute') as anon_series,
    has_function_privilege('public', 'public.get_platform_finance_mrr_by_currency()', 'execute') as public_mrr,
    has_function_privilege('authenticated', 'public.get_platform_finance_mrr_by_currency()', 'execute') as auth_mrr
  `,
);
const post = Array.isArray(postflight) ? postflight[0] : postflight;
if (!post?.mrr_rpc_present || !post?.series_rpc_present) {
  throw new Error(`POSTFLIGHT FAIL presence: ${JSON.stringify(post)}`);
}
if (post.definition_version !== "finance_metrics_v1_20261205") {
  throw new Error(`POSTFLIGHT FAIL definition_version: ${post.definition_version}`);
}
if (post.anon_mrr === true || post.anon_series === true || post.public_mrr === true) {
  throw new Error(`POSTFLIGHT FAIL grants leak to anon/public: ${JSON.stringify(post)}`);
}
console.log(JSON.stringify({ phase: "postflight_pass", post }));

// Management API runs as postgres with auth.uid()=null. Bind a real platform admin JWT for E2E.
const adminRows = await execSql(
  STAGING,
  `
  select auth_user_id::text as auth_user_id
  from public.platform_admins
  where status = 'active' and role = 'super_admin'
  order by created_at
  limit 1
  `,
);
const adminId = Array.isArray(adminRows) ? adminRows[0]?.auth_user_id : null;
if (!adminId) throw new Error("E2E FAIL: no active super_admin on Staging");

const denied = await execSql(
  STAGING,
  `
  do $$
  declare
    v_ok boolean := false;
  begin
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '{}', true);
    begin
      perform public.get_platform_finance_mrr_by_currency();
      v_ok := true;
    exception when others then
      v_ok := false;
    end;
    if v_ok then
      raise exception 'E2E FAIL: unauthenticated call must be denied';
    end if;
  end $$;
  select true as unauthenticated_denied;
  `,
);
console.log(JSON.stringify({ phase: "e2e_access_denied_pass", denied }));

const e2e = await execSql(
  STAGING,
  `
  select set_config('request.jwt.claim.sub', '${adminId}', true);
  select set_config('request.jwt.claims', '{"sub":"${adminId}","role":"authenticated"}', true);

  with
  mrr as (
    select public.get_platform_finance_mrr_by_currency() as payload
  ),
  cash as (
    select public.get_platform_finance_metric_series(
      'gross_collected_cash',
      (current_date - interval '12 months')::date,
      current_date,
      'month'
    ) as payload
  ),
  mrr_series as (
    select public.get_platform_finance_metric_series(
      'mrr',
      (current_date - interval '12 months')::date,
      current_date,
      'month'
    ) as payload
  ),
  norm as (
    select
      public._platform_finance_normalize_monthly_amount(1200, 'yearly') as yearly_norm,
      public._platform_finance_normalize_monthly_amount(100, 'monthly') as monthly_norm,
      public._platform_finance_normalize_monthly_amount(100, 'lifetime') as lifetime_norm
  )
  select
    public.is_platform_admin() as is_admin,
    (select payload from mrr) as mrr_payload,
    (select payload from cash) as cash_payload,
    (select payload from mrr_series) as mrr_series_payload,
    (select yearly_norm from norm) as yearly_norm,
    (select monthly_norm from norm) as monthly_norm,
    (select lifetime_norm from norm) as lifetime_norm,
    (select count(*) from public._platform_finance_eligible_recurring_subscriptions()) as eligible_count
  `,
);

const e2eRow = Array.isArray(e2e) ? e2e[0] : e2e;
const mrrPayload = e2eRow?.mrr_payload;
const cashPayload = e2eRow?.cash_payload;
const mrrSeriesPayload = e2eRow?.mrr_series_payload;

if (!mrrPayload || mrrPayload.mrr_state !== "value") {
  throw new Error(`E2E FAIL mrr_state: ${JSON.stringify(mrrPayload)}`);
}
if (mrrPayload.arr_derived_from !== "mrr_by_currency_x_12") {
  throw new Error(`E2E FAIL arr_derived_from: ${JSON.stringify(mrrPayload)}`);
}
// ARR = 12 × MRR per currency
const mrrMap = mrrPayload.mrr_by_currency || {};
const arrMap = mrrPayload.arr_by_currency || {};
for (const [currency, amount] of Object.entries(mrrMap)) {
  const expected = Math.round(Number(amount) * 12 * 100) / 100;
  const actual = Number(arrMap[currency]);
  if (Math.abs(expected - actual) > 0.011) {
    throw new Error(`E2E FAIL ARR mismatch ${currency}: expected ${expected} got ${actual}`);
  }
}
if (Number(e2eRow.yearly_norm) !== 100) throw new Error(`E2E FAIL yearly_norm=${e2eRow.yearly_norm}`);
if (Number(e2eRow.monthly_norm) !== 100) throw new Error(`E2E FAIL monthly_norm=${e2eRow.monthly_norm}`);
if (e2eRow.lifetime_norm !== null) throw new Error(`E2E FAIL lifetime_norm should be null`);

if (!cashPayload || cashPayload.state !== "value" || cashPayload.metric !== "gross_collected_cash") {
  throw new Error(`E2E FAIL cash series: ${JSON.stringify(cashPayload)}`);
}
if (!mrrSeriesPayload || mrrSeriesPayload.state !== "unavailable") {
  throw new Error(`E2E FAIL mrr series must be unavailable: ${JSON.stringify(mrrSeriesPayload)}`);
}
if (mrrSeriesPayload.reason !== "historical_mrr_snapshots_not_persisted") {
  throw new Error(`E2E FAIL mrr series reason: ${mrrSeriesPayload.reason}`);
}

const preserveClasses = await execSql(
  STAGING,
  `
  select
    to_regclass('public.payment_events') is not null as has_payment_events,
    to_regclass('public.sales_partner_paid_license_activations') is not null as has_spa,
    to_regclass('public.invoices') is not null as has_invoices
  `,
);
const classes = Array.isArray(preserveClasses) ? preserveClasses[0] : preserveClasses;
const preserveRow = {
  pe_499_count: null,
  spa_499_count: null,
  inv_eur299_count: null,
};
if (classes?.has_payment_events) {
  const pe = await execSql(
    STAGING,
    `select count(*)::int as pe_499_count from public.payment_events
     where provider = 'stripe' and provider_event_id like 'evt_1UhA4zJY%' and event_type = 'payment_succeeded'`,
  );
  preserveRow.pe_499_count = Array.isArray(pe) ? pe[0]?.pe_499_count : null;
}
if (classes?.has_spa) {
  const spa = await execSql(
    STAGING,
    `select count(*)::int as spa_499_count from public.sales_partner_paid_license_activations
     where payment_ref like 'evt_1UhA4zJY%' and license_level_key = 'starter'`,
  );
  preserveRow.spa_499_count = Array.isArray(spa) ? spa[0]?.spa_499_count : null;
}
if (classes?.has_invoices) {
  const inv = await execSql(
    STAGING,
    `select count(*)::int as inv_eur299_count from public.invoices
     where invoice_number = 'AIP-INV-000001' and amount = 299.00 and upper(currency) = 'EUR' and status = 'paid'`,
  );
  preserveRow.inv_eur299_count = Array.isArray(inv) ? inv[0]?.inv_eur299_count : null;
}

console.log(
  JSON.stringify(
    {
      phase: "e2e_pass",
      target: STAGING,
      yes: YES,
      mrr_state: mrrPayload.mrr_state,
      mrr_by_currency: mrrMap,
      arr_by_currency: arrMap,
      eligible_count: e2eRow.eligible_count,
      cash_state: cashPayload.state,
      cash_row_count: Array.isArray(cashPayload.rows) ? cashPayload.rows.length : null,
      mrr_series_reason: mrrSeriesPayload.reason,
      preserve: preserveRow,
      note:
        "Staging preserve counts may be 0; Production preserve gates remain for separate YES.",
    },
    null,
    2,
  ),
);

console.log("STAGING_APPLY_COMPLETE");
