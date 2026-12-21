import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

const routes = [
  "app/api/app/sales-partner/sales-links/route.ts",
  "app/api/app/sales-partner/seller-collections/route.ts",
  "app/api/app/sales-partner/commission-terms/route.ts",
  "app/api/app/sales-partner/seller-commission-terms/route.ts",
  "app/api/app/sales-partner/seller-commission-terms/seller-view/route.ts",
  "app/api/app/sales-partner/seller-commission-terms/reaccept/route.ts",
  "app/api/app/sales-partner/seller-commission-terms/translate/start/route.ts",
  "app/api/app/sales-partner/seller-commission-terms/translate/prepare/route.ts",
  "app/api/app/sales-partner/seller-commission-terms/business-languages/route.ts",
  "app/api/app/sales-partner/commission-rules/route.ts",
  "app/api/app/sales-partner/product-commissions/route.ts",
  "app/api/app/sales-partner/ledger/route.ts",
  "app/api/app/sales-partner/reports/route.ts",
  "app/api/public/sales-partner/seller-commission-terms/route.ts",
];

for (const rel of routes) {
  const source = read(rel);
  assert.doesNotMatch(source, /error:\s*error\.message/);
  assert.doesNotMatch(source, /error:\s*upsert\.error\.message/);
  assert.doesNotMatch(source, /error:\s*publish\.error\.message/);
  assert.doesNotMatch(source, /error:\s*message/);
  assert.doesNotMatch(source, /variantsNotice:\s*error\.message/);
  assert.doesNotMatch(source, /Unauthorized/);
}

const salesLinks = read("app/api/app/sales-partner/sales-links/route.ts");
assert.match(salesLinks, /sales_links_unavailable/);
assert.match(salesLinks, /sales_links_write_failed/);
assert.match(salesLinks, /sales_links_revoke_failed/);

const terms = read("app/api/app/sales-partner/seller-commission-terms/route.ts");
assert.match(terms, /seller_commission_terms_unavailable/);
assert.match(terms, /seller_commission_terms_failed/);

const ledger = read("app/api/app/sales-partner/ledger/route.ts");
assert.match(ledger, /ledger_unavailable/);

const companyResults = read("app/api/app/sales-partner/company-seller-results/route.ts");
assert.match(companyResults, /ledger_unavailable/);
assert.match(companyResults, /error: "unauthorized"/);
assert.doesNotMatch(companyResults, /rpc:\s*MERCHANT_LEDGER_RPC/);
assert.doesNotMatch(companyResults, /handoff:/);
assert.doesNotMatch(companyResults, /company_seller_results_rpc_pending/);
assert.doesNotMatch(companyResults, /merchant_ledger_core_pending/);
assert.doesNotMatch(companyResults, /error: "Unauthorized"/);

const reports = read("app/api/app/sales-partner/reports/route.ts");
assert.match(reports, /reports_unavailable/);
assert.match(reports, /reports_failed/);

const publicTerms = read("app/api/public/sales-partner/seller-commission-terms/route.ts");
assert.match(publicTerms, /seller_commission_terms_public_failed/);
assert.doesNotMatch(publicTerms, /error:\s*message/);

for (const rel of [
  "app/api/certified-sales-partner/sales/route.ts",
  "app/api/certified-sales-partner/customers/route.ts",
  "app/api/certified-sales-partner/catalog/route.ts",
  "app/api/certified-sales-partner/portal/route.ts",
  "app/api/certified-sales-partner/bank-profile/route.ts",
  "app/api/certified-sales-partner/settlements/route.ts",
  "app/api/certified-sales-partner/settlements/[id]/preview/route.ts",
]) {
  const source = read(rel);
  assert.doesNotMatch(source, /Unauthorized/);
  assert.match(source, /unauthorized/);
}

const translateStart = read("app/api/app/sales-partner/seller-commission-terms/translate/start/route.ts");
assert.doesNotMatch(translateStart, /detail:\s*translated\.detail/);
assert.doesNotMatch(translateStart, /expected:\s*KC_DOC_PAID_TRANSLATION_YES\.token/);
assert.doesNotMatch(translateStart, /yesToken:\s*KC_DOC_PAID_TRANSLATION_YES\.token/);

const translatePrepare = read("app/api/app/sales-partner/seller-commission-terms/translate/prepare/route.ts");
assert.doesNotMatch(translatePrepare, /yesToken:\s*prepared\.yesToken/);

console.log("sanitised-commercial-errors.contract.test.ts: ok");
