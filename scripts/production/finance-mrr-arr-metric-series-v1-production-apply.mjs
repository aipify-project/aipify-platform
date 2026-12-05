#!/usr/bin/env node
/**
 * Owner YES: YES_PRODUCTION_PLATFORM_FINANCE_MRR_ARR_METRIC_SERIES_V1_20261205
 * Target: qbcqoixhrvhnuwphefvw ONLY · STAGING_SQL=NO · AUTOMATIC_ROLLBACK=NO
 * SQL artifact commit: fd1db14c6131a4345ef6ed98a75060e04fc237e9
 * Pack: docs/platform/AIPIFY_FINANCE_CENTER_MRR_ARR_METRIC_SERIES_PRODUCTION_YES_PACK_V1_20261205.text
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
const YES = "YES_PRODUCTION_PLATFORM_FINANCE_MRR_ARR_METRIC_SERIES_V1_20261205";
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
  if (ref !== PRODUCTION) throw new Error(`Refusing non-production project ${ref}`);
  if (ref === STAGING) throw new Error("Staging forbidden for this runner");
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
  const provided = process.env.AIPIFY_FINANCE_MRR_PRODUCTION_YES?.trim();
  if (provided !== YES) {
    throw new Error(`Missing exact YES env AIPIFY_FINANCE_MRR_PRODUCTION_YES=${YES}`);
  }
  if (process.env.AIPIFY_FINANCE_MRR_PRODUCTION_EXECUTE !== "1") {
    throw new Error("Set AIPIFY_FINANCE_MRR_PRODUCTION_EXECUTE=1 to run apply");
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
    target: PRODUCTION,
    yes: YES,
    artifact: ARTIFACT,
    forwardSha,
    rollbackSha,
    verifySha,
    artifactSha,
  }),
);

const preserveBefore = await execSql(
  PRODUCTION,
  `
  select
    (select count(*)::int from public.payment_events
      where provider = 'stripe'
        and provider_event_id like 'evt_1UhA4zJY%'
        and event_type = 'payment_succeeded') as pe_499_count,
    (select count(*)::int from public.sales_partner_paid_license_activations
      where payment_ref like 'evt_1UhA4zJY%' and license_level_key = 'starter') as spa_499_count,
    (select count(*)::int from public.invoices
      where invoice_number = 'AIP-INV-000001'
        and amount = 299.00
        and upper(currency) = 'EUR'
        and status = 'paid') as inv_eur299_count,
    (select count(*)::int from public.payment_events) as pe_total,
    (select count(*)::int from public.sales_partner_paid_license_activations) as spa_total,
    (select count(*)::int from public.invoices) as inv_total
  `,
);
const before = Array.isArray(preserveBefore) ? preserveBefore[0] : preserveBefore;
if (!before || before.pe_499_count < 1) {
  throw new Error(`PREFLIGHT FAIL preserve NOK 499 evt_: ${JSON.stringify(before)}`);
}
if (!before || before.spa_499_count < 1) {
  throw new Error(`PREFLIGHT FAIL preserve SPA starter: ${JSON.stringify(before)}`);
}
if (!before || before.inv_eur299_count < 1) {
  throw new Error(`PREFLIGHT FAIL preserve EUR 299 invoice: ${JSON.stringify(before)}`);
}
console.log(JSON.stringify({ phase: "preflight_preserve_pass", before }));

const preflight = await execSql(
  PRODUCTION,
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
  throw new Error("REFUSE: functions already present — no replay on Production");
}

const sql = fs.readFileSync(path.join(ROOT, FORWARD), "utf8");
await execSql(PRODUCTION, sql);
console.log(JSON.stringify({ phase: "applied", bytes: sql.length, target: PRODUCTION }));
try {
  await execSql(PRODUCTION, "NOTIFY pgrst, 'reload schema';");
} catch {
  console.log(JSON.stringify({ phase: "notify_best_effort_skipped" }));
}

const postflight = await execSql(
  PRODUCTION,
  `
  select
    to_regprocedure('public.get_platform_finance_mrr_by_currency()') is not null as mrr_rpc_present,
    to_regprocedure('public.get_platform_finance_metric_series(text,date,date,text)') is not null as series_rpc_present,
    public._platform_finance_metrics_definition_version() as definition_version,
    has_function_privilege('anon', 'public.get_platform_finance_mrr_by_currency()', 'execute') as anon_mrr,
    has_function_privilege('anon', 'public.get_platform_finance_metric_series(text,date,date,text)', 'execute') as anon_series,
    has_function_privilege('public', 'public.get_platform_finance_mrr_by_currency()', 'execute') as public_mrr,
    has_function_privilege('public', 'public.get_platform_finance_metric_series(text,date,date,text)', 'execute') as public_series,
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
if (
  post.anon_mrr === true ||
  post.anon_series === true ||
  post.public_mrr === true ||
  post.public_series === true
) {
  throw new Error(`POSTFLIGHT FAIL grants leak to anon/public: ${JSON.stringify(post)}`);
}
console.log(JSON.stringify({ phase: "postflight_pass", post }));

const adminRows = await execSql(
  PRODUCTION,
  `
  select auth_user_id::text as auth_user_id
  from public.platform_admins
  where status = 'active' and role = 'super_admin'
  order by created_at
  limit 1
  `,
);
const adminId = Array.isArray(adminRows) ? adminRows[0]?.auth_user_id : null;
if (!adminId) throw new Error("E2E FAIL: no active super_admin on Production");

await execSql(
  PRODUCTION,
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
console.log(JSON.stringify({ phase: "e2e_access_denied_pass" }));

const e2e = await execSql(
  PRODUCTION,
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
  arr_series as (
    select public.get_platform_finance_metric_series(
      'arr',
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
    (select payload from arr_series) as arr_series_payload,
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
const arrSeriesPayload = e2eRow?.arr_series_payload;

if (!e2eRow?.is_admin) throw new Error("E2E FAIL: is_platform_admin false for super_admin JWT");
if (!mrrPayload || mrrPayload.mrr_state !== "value") {
  throw new Error(`E2E FAIL mrr_state: ${JSON.stringify(mrrPayload)}`);
}
if (mrrPayload.definition_version !== "finance_metrics_v1_20261205") {
  throw new Error(`E2E FAIL definition_version: ${mrrPayload.definition_version}`);
}
if (mrrPayload.arr_derived_from !== "mrr_by_currency_x_12") {
  throw new Error(`E2E FAIL arr_derived_from: ${JSON.stringify(mrrPayload)}`);
}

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
const cashRows = Array.isArray(cashPayload.rows) ? cashPayload.rows : [];
const nokCash = cashRows.filter((r) => String(r.currency).toUpperCase() === "NOK");
const nokSum = nokCash.reduce((s, r) => s + Number(r.value || 0), 0);
if (nokSum < 499) {
  throw new Error(`E2E FAIL expected NOK cash ≥ 499 in series, got ${nokSum}: ${JSON.stringify(nokCash)}`);
}

if (!mrrSeriesPayload || mrrSeriesPayload.state !== "unavailable") {
  throw new Error(`E2E FAIL mrr series must be unavailable: ${JSON.stringify(mrrSeriesPayload)}`);
}
if (mrrSeriesPayload.reason !== "historical_mrr_snapshots_not_persisted") {
  throw new Error(`E2E FAIL mrr series reason: ${mrrSeriesPayload.reason}`);
}
if (!arrSeriesPayload || arrSeriesPayload.state !== "unavailable") {
  throw new Error(`E2E FAIL arr series must be unavailable: ${JSON.stringify(arrSeriesPayload)}`);
}
if (arrSeriesPayload.reason !== "historical_mrr_snapshots_not_persisted") {
  throw new Error(`E2E FAIL arr series reason: ${arrSeriesPayload.reason}`);
}

const preserveAfter = await execSql(
  PRODUCTION,
  `
  select
    (select count(*)::int from public.payment_events
      where provider = 'stripe'
        and provider_event_id like 'evt_1UhA4zJY%'
        and event_type = 'payment_succeeded') as pe_499_count,
    (select count(*)::int from public.sales_partner_paid_license_activations
      where payment_ref like 'evt_1UhA4zJY%' and license_level_key = 'starter') as spa_499_count,
    (select count(*)::int from public.invoices
      where invoice_number = 'AIP-INV-000001'
        and amount = 299.00
        and upper(currency) = 'EUR'
        and status = 'paid') as inv_eur299_count,
    (select count(*)::int from public.payment_events) as pe_total,
    (select count(*)::int from public.sales_partner_paid_license_activations) as spa_total,
    (select count(*)::int from public.invoices) as inv_total,
    (select raw_payload->>'amount_total' from public.payment_events
      where provider_event_id like 'evt_1UhA4zJY%' and event_type = 'payment_succeeded' limit 1) as pe_amount_total,
    (select upper(raw_payload->>'currency') from public.payment_events
      where provider_event_id like 'evt_1UhA4zJY%' and event_type = 'payment_succeeded' limit 1) as pe_currency
  `,
);
const after = Array.isArray(preserveAfter) ? preserveAfter[0] : preserveAfter;
if (
  after.pe_499_count !== before.pe_499_count ||
  after.spa_499_count !== before.spa_499_count ||
  after.inv_eur299_count !== before.inv_eur299_count ||
  after.pe_total !== before.pe_total ||
  after.spa_total !== before.spa_total ||
  after.inv_total !== before.inv_total
) {
  throw new Error(
    `POSTFLIGHT FAIL preserve drift before=${JSON.stringify(before)} after=${JSON.stringify(after)}`,
  );
}
if (String(after.pe_amount_total) !== "49900" || String(after.pe_currency) !== "NOK") {
  throw new Error(`POSTFLIGHT FAIL NOK 499 payload: ${JSON.stringify(after)}`);
}

const out = {
  phase: "e2e_pass",
  target: PRODUCTION,
  yes: YES,
  definition_version: mrrPayload.definition_version,
  mrr_state: mrrPayload.mrr_state,
  mrr_by_currency: mrrMap,
  arr_by_currency: arrMap,
  eligible_subscription_count: mrrPayload.eligible_subscription_count,
  eligible_count: e2eRow.eligible_count,
  cash_state: cashPayload.state,
  cash_rows: cashRows,
  nok_cash_sum: nokSum,
  mrr_series_state: mrrSeriesPayload.state,
  mrr_series_reason: mrrSeriesPayload.reason,
  arr_series_state: arrSeriesPayload.state,
  arr_series_reason: arrSeriesPayload.reason,
  preserve: after,
  grants: {
    anon_mrr: post.anon_mrr,
    anon_series: post.anon_series,
    public_mrr: post.public_mrr,
    public_series: post.public_series,
    auth_mrr: post.auth_mrr,
  },
};
console.log(JSON.stringify(out, null, 2));
fs.writeFileSync(
  path.join(ROOT, "scripts/production/finance-mrr-arr-metric-series-v1-production-apply-last.json"),
  JSON.stringify(out, null, 2) + "\n",
);
console.log("PRODUCTION_APPLY_COMPLETE");
