#!/usr/bin/env node
/**
 * Production unix-ts hotfix + postflight for Finance MRR/ARR metric series.
 * Parent sealed apply already ran once under YES_PRODUCTION_…_V1_20261205.
 * This only CREATE OR REPLACE get_platform_finance_metric_series for Unix epoch created.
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
const HOTFIX =
  "docs/platform/sql-candidates/20261205083000_production_platform_finance_metric_series_unix_ts_hotfix_v1.sql";
const EXPECT = "22f559e796cb94a18f7abc68842b4fbd3efcd7cdf0e92d01e965c33196e4defc";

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

async function q(sql) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${PRODUCTION}/database/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query: sql }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`SQL HTTP ${res.status}: ${text.slice(0, 5000)}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

const sqlPath = path.join(ROOT, HOTFIX);
const sha = createHash("sha256").update(fs.readFileSync(sqlPath)).digest("hex");
if (sha !== EXPECT) throw new Error(`Hotfix SHA mismatch: ${sha}`);
const sql = fs.readFileSync(sqlPath, "utf8");
console.log(JSON.stringify({ phase: "hotfix_apply_start", sha, bytes: sql.length }));
await q(sql);
console.log(JSON.stringify({ phase: "hotfix_applied" }));
try {
  await q("NOTIFY pgrst, 'reload schema';");
} catch {
  /* best effort */
}

const admin = (
  await q(`
  select auth_user_id::text as id
  from public.platform_admins
  where status = 'active' and role = 'super_admin'
  order by created_at
  limit 1
`)
)[0].id;

const e2e = await q(`
select set_config('request.jwt.claim.sub', '${admin}', true);
select set_config('request.jwt.claims', '{"sub":"${admin}","role":"authenticated"}', true);
with
mrr as (select public.get_platform_finance_mrr_by_currency() as payload),
cash as (
  select public.get_platform_finance_metric_series(
    'gross_collected_cash',
    (current_date - interval '12 months')::date,
    current_date,
    'month'
  ) as payload
),
mrr_s as (
  select public.get_platform_finance_metric_series(
    'mrr',
    (current_date - interval '12 months')::date,
    current_date,
    'month'
  ) as payload
),
arr_s as (
  select public.get_platform_finance_metric_series(
    'arr',
    (current_date - interval '12 months')::date,
    current_date,
    'month'
  ) as payload
)
select
  public.is_platform_admin() as is_admin,
  (select payload from mrr) as mrr_payload,
  (select payload from cash) as cash_payload,
  (select payload from mrr_s) as mrr_series_payload,
  (select payload from arr_s) as arr_series_payload,
  (select count(*) from public._platform_finance_eligible_recurring_subscriptions()) as eligible_count,
  has_function_privilege('anon', 'public.get_platform_finance_mrr_by_currency()', 'execute') as anon_mrr,
  has_function_privilege('anon', 'public.get_platform_finance_metric_series(text,date,date,text)', 'execute') as anon_series,
  has_function_privilege('public', 'public.get_platform_finance_mrr_by_currency()', 'execute') as public_mrr,
  has_function_privilege('public', 'public.get_platform_finance_metric_series(text,date,date,text)', 'execute') as public_series,
  (select count(*)::int from public.payment_events
    where provider = 'stripe' and provider_event_id like 'evt_1UhA4zJY%' and event_type = 'payment_succeeded') as pe_499_count,
  (select count(*)::int from public.sales_partner_paid_license_activations
    where payment_ref like 'evt_1UhA4zJY%' and license_level_key = 'starter') as spa_499_count,
  (select count(*)::int from public.invoices
    where invoice_number = 'AIP-INV-000001' and amount = 299.00 and upper(currency) = 'EUR' and status = 'paid') as inv_eur299_count,
  (select raw_payload->>'amount_total' from public.payment_events
    where provider_event_id like 'evt_1UhA4zJY%' limit 1) as pe_amount_total
`);

const row = Array.isArray(e2e) ? e2e[0] : e2e;
const mrr = row.mrr_payload;
const cash = row.cash_payload;
const mrrS = row.mrr_series_payload;
const arrS = row.arr_series_payload;

if (!row.is_admin) throw new Error("not admin");
if (mrr.mrr_state !== "value") throw new Error(`mrr state ${JSON.stringify(mrr)}`);
if (mrr.definition_version !== "finance_metrics_v1_20261205") throw new Error("def");
if (mrr.arr_derived_from !== "mrr_by_currency_x_12") throw new Error("arr derive");
for (const [c, a] of Object.entries(mrr.mrr_by_currency || {})) {
  const exp = Math.round(Number(a) * 12 * 100) / 100;
  if (Math.abs(exp - Number(mrr.arr_by_currency[c])) > 0.011) throw new Error(`arr mismatch ${c}`);
}
if (cash.state !== "value") throw new Error(`cash state ${JSON.stringify(cash)}`);
const rows = cash.rows || [];
const nok = rows.filter((r) => String(r.currency).toUpperCase() === "NOK");
const nokSum = nok.reduce((s, r) => s + Number(r.value || 0), 0);
if (nokSum < 499) throw new Error(`nok cash ${nokSum} ${JSON.stringify(nok)}`);
if (mrrS.state !== "unavailable" || mrrS.reason !== "historical_mrr_snapshots_not_persisted") {
  throw new Error("mrr series");
}
if (arrS.state !== "unavailable" || arrS.reason !== "historical_mrr_snapshots_not_persisted") {
  throw new Error("arr series");
}
if (row.anon_mrr || row.anon_series || row.public_mrr || row.public_series) throw new Error("grants");
if (
  row.pe_499_count !== 1 ||
  row.spa_499_count !== 1 ||
  row.inv_eur299_count !== 1 ||
  String(row.pe_amount_total) !== "49900"
) {
  throw new Error(`preserve ${JSON.stringify(row)}`);
}

const out = {
  phase: "production_postflight_pass",
  hotfix_sha: sha,
  definition_version: mrr.definition_version,
  mrr_state: mrr.mrr_state,
  mrr_by_currency: mrr.mrr_by_currency,
  arr_by_currency: mrr.arr_by_currency,
  eligible_subscription_count: mrr.eligible_subscription_count,
  eligible_count: row.eligible_count,
  cash_state: cash.state,
  cash_rows: rows,
  nok_cash_sum: nokSum,
  mrr_series_reason: mrrS.reason,
  arr_series_reason: arrS.reason,
  preserve: {
    pe_499_count: row.pe_499_count,
    spa_499_count: row.spa_499_count,
    inv_eur299_count: row.inv_eur299_count,
    pe_amount_total: row.pe_amount_total,
  },
  grants: {
    anon_mrr: row.anon_mrr,
    anon_series: row.anon_series,
    public_mrr: row.public_mrr,
    public_series: row.public_series,
  },
};
console.log(JSON.stringify(out, null, 2));
fs.writeFileSync(
  path.join(ROOT, "scripts/production/finance-mrr-arr-metric-series-v1-production-apply-last.json"),
  JSON.stringify(out, null, 2) + "\n",
);
console.log("PRODUCTION_POSTFLIGHT_COMPLETE");
