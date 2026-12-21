import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

const routes = [
  "app/api/partners-portal/economy/route.ts",
  "app/api/partners-portal/economy/sales/route.ts",
  "app/api/partners-portal/economy/commissions/route.ts",
  "app/api/partners-portal/economy/invoices/route.ts",
  "app/api/partners-portal/economy/agreements/route.ts",
  "app/api/partners-portal/economy/settlements/route.ts",
  "app/api/partners-portal/economy/settlements/[id]/route.ts",
  "app/api/partners-portal/dashboard/route.ts",
];

for (const rel of routes) {
  const source = read(rel);
  assert.doesNotMatch(source, /error:\s*error\.message/);
  assert.doesNotMatch(source, /Failed to /);
  assert.doesNotMatch(source, /GROWTH dashboard/);
  assert.match(source, /requirePartnersPortalApiAccess/);
}

assert.match(read("app/api/partners-portal/economy/route.ts"), /economy_unavailable/);
assert.match(read("app/api/partners-portal/economy/route.ts"), /economy_failed/);
assert.match(read("app/api/partners-portal/economy/sales/route.ts"), /economy_sales_unavailable/);
assert.match(read("app/api/partners-portal/economy/commissions/route.ts"), /economy_commissions_unavailable/);
assert.match(read("app/api/partners-portal/economy/invoices/route.ts"), /economy_invoices_unavailable/);
assert.match(read("app/api/partners-portal/economy/agreements/route.ts"), /economy_agreement_failed/);
assert.match(read("app/api/partners-portal/economy/settlements/route.ts"), /economy_settlement_failed/);
assert.match(read("app/api/partners-portal/economy/settlements/[id]/route.ts"), /economy_settlement_unavailable/);
assert.match(read("app/api/partners-portal/dashboard/route.ts"), /dashboard_unavailable/);
assert.match(read("app/api/partners-portal/dashboard/route.ts"), /dashboard_failed/);
assert.doesNotMatch(
  read("components/partners-portal/GrowthPartnerEconomyPanel.tsx"),
  /setError\(body\.error/,
);
assert.match(
  read("components/partners-portal/GrowthPartnerEconomyPanel.tsx"),
  /overviewRes\.status === 401 \|\| overviewRes\.status === 403/,
);
assert.match(
  read("components/partners-portal/GrowthPartnerEconomyPanel.tsx"),
  /denied \? labels\.accessDenied : labels\.loadError/,
);
assert.match(
  read("components/partners-portal/GrowthPartnerEconomyPanel.tsx"),
  /\{error\}/,
);
assert.match(
  read("components/partners-portal/GrowthPartnerEconomyPanel.tsx"),
  /labels\.retry/,
);
assert.doesNotMatch(
  read("components/partners-portal/GrowthPartnerEconomyPanel.tsx"),
  /setError\(labels\.accessDenied\)/,
);

console.log("sanitised-economy-errors.contract.test.ts: ok");
