#!/usr/bin/env node
/**
 * Read-only Stripe TEST price inventory for public checkout matrix.
 * Usage:
 *   STRIPE_SECRET_KEY=sk_test_… node scripts/staging/stripe-test-price-inventory-readonly.mjs
 * Refuses live keys. Never creates products/prices. Never prints full secret.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "../..");
const secret = (process.env.STRIPE_SECRET_KEY || "").trim();

if (!secret) {
  console.error("BLOCKED: set STRIPE_SECRET_KEY=sk_test_… (or rk_test_…)");
  process.exit(2);
}
if (secret.startsWith("sk_live") || secret.startsWith("rk_live")) {
  console.error("REFUSED: live Stripe key — TEST inventory only");
  process.exit(2);
}
if (!secret.startsWith("sk_test") && !secret.startsWith("rk_test")) {
  console.error("REFUSED: unrecognized Stripe key prefix");
  process.exit(2);
}

const expected = [
  { offerId: "kompis_web_standard_month_nok", amountMajor: 599, interval: "month", productHint: "kompis" },
  { offerId: "kompis_web_standard_year_nok", amountMajor: 5990, interval: "year", productHint: "kompis" },
  { offerId: "kompis_web_pro_month_nok", amountMajor: 1199, interval: "month", productHint: "kompis" },
  { offerId: "kompis_web_pro_year_nok", amountMajor: 11990, interval: "year", productHint: "kompis" },
  { offerId: "sales_partner_commercial_starter_month_nok", amountMajor: 499, interval: "month", productHint: "sales_partner", knownPriceId: "price_1Uh2xcJYPkrdM68VKKc4Y2hJ" },
  { offerId: "sales_partner_commercial_starter_year_nok", amountMajor: null, interval: "year", productHint: "sales_partner", amountAuthority: "MISSING_CORE_ANNUAL" },
  { offerId: "sales_partner_commercial_business_month_nok", amountMajor: 1499, interval: "month", productHint: "sales_partner" },
  { offerId: "sales_partner_commercial_business_year_nok", amountMajor: null, interval: "year", productHint: "sales_partner", amountAuthority: "MISSING_CORE_ANNUAL" },
  { offerId: "sales_partner_commercial_professional_month_nok", amountMajor: 2499, interval: "month", productHint: "sales_partner" },
  { offerId: "sales_partner_commercial_professional_year_nok", amountMajor: null, interval: "year", productHint: "sales_partner", amountAuthority: "MISSING_CORE_ANNUAL" },
  { offerId: "sales_partner_commercial_enterprise_month_nok", amountMajor: 4999, interval: "month", productHint: "sales_partner" },
  { offerId: "sales_partner_commercial_enterprise_year_nok", amountMajor: null, interval: "year", productHint: "sales_partner", amountAuthority: "MISSING_CORE_ANNUAL" },
];

async function stripeGet(pathname) {
  const res = await fetch(`https://api.stripe.com/v1${pathname}`, {
    headers: { Authorization: `Bearer ${secret}` },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Stripe HTTP ${res.status}: ${data?.error?.message || "error"}`);
  }
  return data;
}

const prices = [];
let startingAfter = null;
for (let page = 0; page < 20; page += 1) {
  const q = new URLSearchParams({ limit: "100", "expand[]": "data.product" });
  if (startingAfter) q.set("starting_after", startingAfter);
  const batch = await stripeGet(`/prices?${q.toString()}`);
  for (const row of batch.data || []) {
    if (row.livemode === true) continue;
    prices.push({
      id: row.id,
      product: typeof row.product === "string" ? row.product : row.product?.id,
      productName: typeof row.product === "object" ? row.product?.name : null,
      active: row.active,
      currency: String(row.currency || "").toUpperCase(),
      unitAmount: row.unit_amount,
      amountMajor: typeof row.unit_amount === "number" ? row.unit_amount / 100 : null,
      interval: row.recurring?.interval || null,
      nickname: row.nickname || null,
    });
  }
  if (!batch.has_more) break;
  startingAfter = batch.data[batch.data.length - 1]?.id;
  if (!startingAfter) break;
}

function matchExpected(exp) {
  if (exp.amountAuthority === "MISSING_CORE_ANNUAL") {
    return { status: "amount_authority_missing", matches: [] };
  }
  if (exp.knownPriceId) {
    const hit = prices.find((p) => p.id === exp.knownPriceId);
    return hit
      ? { status: "known_test_id_found", matches: [hit] }
      : { status: "known_test_id_missing_in_account", matches: [] };
  }
  const matches = prices.filter(
    (p) =>
      p.active &&
      p.currency === "NOK" &&
      p.interval === exp.interval &&
      p.amountMajor === exp.amountMajor
  );
  if (matches.length === 1) return { status: "unique_amount_match", matches };
  if (matches.length > 1) return { status: "ambiguous_amount_matches", matches };
  return { status: "missing_test_price", matches: [] };
}

const reconciliation = expected.map((exp) => {
  const result = matchExpected(exp);
  return {
    offerId: exp.offerId,
    amountMajor: exp.amountMajor,
    interval: exp.interval,
    ...result,
    candidatePriceIds: result.matches.map((m) => m.id),
  };
});

const out = {
  mode: "stripe_test_readonly",
  keyPrefix: secret.slice(0, 7) + "…",
  priceCountTest: prices.length,
  reconciliation,
  allTestPrices: prices,
  at: new Date().toISOString(),
};

const outPath = path.join(ROOT, "scripts/staging/stripe-test-price-inventory-readonly-last.json");
fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n");
console.log(
  JSON.stringify(
    {
      priceCountTest: prices.length,
      reconciliation: reconciliation.map((r) => ({
        offerId: r.offerId,
        status: r.status,
        candidatePriceIds: r.candidatePriceIds,
      })),
      outPath: "scripts/staging/stripe-test-price-inventory-readonly-last.json",
    },
    null,
    2
  )
);
