#!/usr/bin/env node
/**
 * Owner YES: YES_PRODUCTION_PLATFORM_FINANCE_INVOICE_REGISTER_CORRECTION_AIP_INV_000001_V1_20261205
 * Production: qbcqoixhrvhnuwphefvw
 * Immutable SQL commit: fa84f1847159f2be7788a3df7e111fc93b2b1cee
 * AUTOMATIC_ROLLBACK=NO · STRIPE_WRITES=NO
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
const YES = "YES_PRODUCTION_PLATFORM_FINANCE_INVOICE_REGISTER_CORRECTION_AIP_INV_000001_V1_20261205";
const ARTIFACT = "fa84f1847159f2be7788a3df7e111fc93b2b1cee";

const FORWARD =
  "docs/platform/sql-candidates/20261205190000_platform_finance_invoice_register_correction_v1.sql";
const ROLLBACK =
  "docs/platform/sql-candidates/20261205190000_platform_finance_invoice_register_correction_v1_rollback.sql";
const VERIFY =
  "docs/platform/sql-candidates/20261205190000_platform_finance_invoice_register_correction_v1_verify_readonly.sql";

const EXPECT_FORWARD = "85f7e58528d1102056a5dc7516d377682a2d899fe1d3ab7301d0f798c27d5f36";
const EXPECT_ROLLBACK = "1a589a1f263d676a38d5ed1a9d79436cb6d6a5ef76451eb450e78a1bbacf2746";
const EXPECT_VERIFY = "43a69db4067b08969db5c4b7c651a82643ce9dfb617d51327ed01d24941afb04";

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
  const token = getToken();
  if (!token) throw new Error("Missing SUPABASE_ACCESS_TOKEN");
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`SQL HTTP ${res.status} [${ref}]: ${text.slice(0, 5000)}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

if (process.env.AIPIFY_FINANCE_INVOICE_CORRECTION_YES?.trim() !== YES) {
  throw new Error(`Missing exact YES env AIPIFY_FINANCE_INVOICE_CORRECTION_YES=${YES}`);
}
if (process.env.AIPIFY_FINANCE_INVOICE_CORRECTION_EXECUTE !== "1") {
  throw new Error("Set AIPIFY_FINANCE_INVOICE_CORRECTION_EXECUTE=1");
}

const forwardSha = shaFile(FORWARD);
const rollbackSha = shaFile(ROLLBACK);
const verifySha = shaFile(VERIFY);
if (forwardSha !== EXPECT_FORWARD) throw new Error(`Forward SHA mismatch: ${forwardSha}`);
if (rollbackSha !== EXPECT_ROLLBACK) throw new Error(`Rollback SHA mismatch: ${rollbackSha}`);
if (verifySha !== EXPECT_VERIFY) throw new Error(`Verify SHA mismatch: ${verifySha}`);
for (const [rel, expect] of [
  [FORWARD, EXPECT_FORWARD],
  [ROLLBACK, EXPECT_ROLLBACK],
  [VERIFY, EXPECT_VERIFY],
]) {
  const blob = createHash("sha256")
    .update(execSync(`git show ${ARTIFACT}:${rel}`, { cwd: ROOT, encoding: "buffer" }))
    .digest("hex");
  if (blob !== expect) throw new Error(`Artifact blob mismatch ${rel}: ${blob}`);
}

console.log(JSON.stringify({ phase: "preflight_sha", target: PRODUCTION, yes: YES, artifact: ARTIFACT, forwardSha, rollbackSha, verifySha }));

async function schemaCompat(ref) {
  const rows = await execSql(
    ref,
    `
    select
      current_database() as db,
      to_regprocedure('public.is_platform_admin()') is not null as has_admin,
      to_regclass('public.invoices') is not null as has_invoices,
      to_regclass('public.payment_events') is not null as has_payment_events,
      to_regclass('public.subscriptions') is not null as has_subscriptions,
      to_regclass('public.sales_partner_paid_license_activations') is not null as has_spa,
      to_regprocedure('public.get_platform_finance_invoice_register(boolean)') is not null as register_already,
      exists(select 1 from information_schema.columns where table_schema='public' and table_name='invoices' and column_name='kid_number') as has_kid,
      exists(select 1 from information_schema.columns where table_schema='public' and table_name='invoices' and column_name='provider_payment_id') as has_provider_payment_id,
      (select count(*)::int from public.platform_admins where status='active' and role='super_admin') as super_admin_count
    `,
  );
  return Array.isArray(rows) ? rows[0] : rows;
}

const stagingCompat = await schemaCompat(STAGING);
// Staging may lack public.invoices (schema drift). Shared auth + payment/SPA objects must still exist.
if (!stagingCompat?.has_admin || !stagingCompat?.has_payment_events || !stagingCompat?.has_subscriptions) {
  throw new Error(`STAGING COMPAT FAIL shared objects: ${JSON.stringify(stagingCompat)}`);
}
if (!stagingCompat.has_spa || (stagingCompat.super_admin_count ?? 0) < 1) {
  throw new Error(`STAGING COMPAT FAIL spa/auth: ${JSON.stringify(stagingCompat)}`);
}
const stagingNote = stagingCompat.has_invoices
  ? "staging_has_invoices"
  : "staging_invoices_absent_known_drift_production_is_authoritative_for_invoice_register";
console.log(JSON.stringify({ phase: "staging_compat_pass", stagingNote, stagingCompat }));

const prodCompat = await schemaCompat(PRODUCTION);
if (!prodCompat?.has_admin || !prodCompat?.has_invoices || !prodCompat?.has_payment_events) {
  throw new Error(`PRODUCTION COMPAT FAIL: ${JSON.stringify(prodCompat)}`);
}
if (!prodCompat.has_kid || !prodCompat.has_provider_payment_id || !prodCompat.has_spa) {
  throw new Error(`PRODUCTION COMPAT FAIL columns/spa: ${JSON.stringify(prodCompat)}`);
}
if ((prodCompat.super_admin_count ?? 0) < 1) {
  throw new Error("PRODUCTION COMPAT FAIL: no super_admin");
}
if (prodCompat.register_already) {
  throw new Error("REFUSE: register already present — no Production replay");
}

const before = await execSql(
  PRODUCTION,
  `
  select
    (select count(*)::int from public.invoices where id='5ddc5fbb-17ee-44c3-a881-1a8f8d5f8ccf' and invoice_number='AIP-INV-000001' and amount=299.00 and upper(currency)='EUR') as inv_placeholder,
    (select count(*)::int from public.payment_events where provider_event_id='evt_1UhA4zJYPkrdM68VOOjFcV3j' and event_type='payment_succeeded') as pe_499,
    (select count(*)::int from public.sales_partner_paid_license_activations where payment_ref='evt_1UhA4zJYPkrdM68VOOjFcV3j' and license_level_key='starter') as spa_499,
    (select count(*)::int from public.subscriptions where id='bf8a5bcc-92b6-4f1e-bc65-de8c1bafb26f' and status='active' and billing_cycle='lifetime') as lifetime_active,
    (select count(*)::int from public.invoices) as invoices_total,
    (select count(*)::int from public.payment_events) as pe_total,
    (select raw_payload->>'invoice' from public.payment_events where provider_event_id='evt_1UhA4zJYPkrdM68VOOjFcV3j' limit 1) as stripe_invoice
  `,
);
const b = Array.isArray(before) ? before[0] : before;
if (!b || b.inv_placeholder < 1 || b.pe_499 < 1 || b.spa_499 < 1 || b.lifetime_active < 1) {
  throw new Error(`PRODUCTION PREFLIGHT PRESERVE FAIL: ${JSON.stringify(b)}`);
}
if (String(b.stripe_invoice) !== "in_1UhA4YJYPkrdM68V13P7M7DG") {
  throw new Error(`PRODUCTION PREFLIGHT Stripe invoice ref mismatch: ${JSON.stringify(b)}`);
}
console.log(JSON.stringify({ phase: "production_preflight_pass", before: b }));

const sql = fs.readFileSync(path.join(ROOT, FORWARD), "utf8");
await execSql(PRODUCTION, sql);
console.log(JSON.stringify({ phase: "production_applied", bytes: sql.length, target: PRODUCTION }));
try {
  await execSql(PRODUCTION, "NOTIFY pgrst, 'reload schema';");
} catch {
  /* best effort */
}

const admin = (
  await execSql(
    PRODUCTION,
    `select auth_user_id::text as id from public.platform_admins where status='active' and role='super_admin' order by created_at limit 1`,
  )
)[0]?.id;
if (!admin) throw new Error("POSTFLIGHT: no super_admin");

const post = await execSql(
  PRODUCTION,
  `
  select set_config('request.jwt.claim.sub', '${admin}', true);
  select set_config('request.jwt.claims', '{"sub":"${admin}","role":"authenticated"}', true);
  select
    public.is_platform_admin() as is_admin,
    to_regclass('public.platform_invoice_economic_classifications') is not null as class_table,
    to_regprocedure('public.get_platform_finance_invoice_register(boolean)') is not null as register_rpc,
    public._platform_finance_invoice_register_definition_version() as def,
    public.get_platform_finance_invoice_register(true) as verified,
    public.get_platform_finance_invoice_register(false) as full_reg,
    has_function_privilege('anon', 'public.get_platform_finance_invoice_register(boolean)', 'execute') as anon_exec,
    has_function_privilege('public', 'public.get_platform_finance_invoice_register(boolean)', 'execute') as public_exec,
    (select record_class from public.platform_invoice_economic_classifications where invoice_id='5ddc5fbb-17ee-44c3-a881-1a8f8d5f8ccf') as placeholder_class,
    (select count(*)::int from public.invoices where id='5ddc5fbb-17ee-44c3-a881-1a8f8d5f8ccf' and amount=299.00 and upper(currency)='EUR') as inv_placeholder,
    (select count(*)::int from public.payment_events where provider_event_id='evt_1UhA4zJYPkrdM68VOOjFcV3j') as pe_499,
    (select count(*)::int from public.sales_partner_paid_license_activations where payment_ref='evt_1UhA4zJYPkrdM68VOOjFcV3j') as spa_499,
    (select count(*)::int from public.subscriptions where id='bf8a5bcc-92b6-4f1e-bc65-de8c1bafb26f' and status='active') as lifetime_active,
    (select count(*)::int from public.invoices) as invoices_total,
    (select count(*)::int from public.payment_events) as pe_total
  `,
);
const p = Array.isArray(post) ? post[0] : post;
if (!p?.is_admin || !p.class_table || !p.register_rpc) throw new Error(`POSTFLIGHT presence fail: ${JSON.stringify(p)}`);
if (p.def !== "finance_invoice_register_v1_20261205") throw new Error(`def ${p.def}`);
if (p.placeholder_class !== "manual_lifetime_placeholder") throw new Error(`class ${p.placeholder_class}`);
if (p.anon_exec || p.public_exec) throw new Error("grants leak");
if (p.inv_placeholder !== b.inv_placeholder || p.pe_499 !== b.pe_499 || p.spa_499 !== b.spa_499 || p.lifetime_active !== b.lifetime_active) {
  throw new Error(`preserve drift ${JSON.stringify({ b, p })}`);
}
if (p.invoices_total !== b.invoices_total || p.pe_total !== b.pe_total) {
  throw new Error(`count drift invoices/pe ${JSON.stringify({ b, p })}`);
}

const verifiedRows = Array.isArray(p.verified?.rows) ? p.verified.rows : [];
const fullRows = Array.isArray(p.full_reg?.rows) ? p.full_reg.rows : [];
const nok = verifiedRows.filter(
  (r) =>
    String(r.currency).toUpperCase() === "NOK" &&
    Number(r.amount_major) === 499 &&
    String(r.stripe_invoice_id || r.provider_payment_id || "") === "in_1UhA4YJYPkrdM68V13P7M7DG",
);
if (nok.length < 1) throw new Error(`verified cash missing NOK 499 projection: ${JSON.stringify(verifiedRows)}`);
if (verifiedRows.some((r) => String(r.document_number) === "AIP-INV-000001")) {
  throw new Error("placeholder leaked into verified cash register");
}
if (!fullRows.some((r) => String(r.document_number) === "AIP-INV-000001" && r.record_class === "manual_lifetime_placeholder")) {
  throw new Error("full register missing classified placeholder");
}

const out = {
  phase: "production_postflight_pass",
  definition_version: p.def,
  before: b,
  after_preserve: {
    inv_placeholder: p.inv_placeholder,
    pe_499: p.pe_499,
    spa_499: p.spa_499,
    lifetime_active: p.lifetime_active,
    invoices_total: p.invoices_total,
    pe_total: p.pe_total,
  },
  placeholder_class: p.placeholder_class,
  verified_cash_rows: verifiedRows,
  nok_projection: nok[0],
  full_row_count: fullRows.length,
  verified_row_count: verifiedRows.length,
};
console.log(JSON.stringify(out, null, 2));
fs.writeFileSync(
  path.join(ROOT, "scripts/production/finance-invoice-register-correction-v1-apply-last.json"),
  JSON.stringify(out, null, 2) + "\n",
);
console.log("PRODUCTION_INVOICE_REGISTER_CORRECTION_COMPLETE");
