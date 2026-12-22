import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("seller link list does not claim all products when Core stored no product", () => {
  const panel = readFileSync("components/partners-portal/CertifiedSalesPartnerLinkPanel.tsx", "utf8");
  assert.match(panel, /labels\.productUnknown/);
  assert.doesNotMatch(panel, /labels\.allProducts/);
  assert.match(panel, /link\.productKey/);
  assert.doesNotMatch(panel, /name="product_id"/);
  assert.match(panel, /CspCampaignProductCombobox/);
  assert.match(panel, /campaign-stats/);
  assert.match(readFileSync("components/partners-portal/csp-sales-links-client.ts", "utf8"), /link\.productKey == null \|\| link\.productKey === wanted/);
});

test("own-link reader returns stored product_key and never invents all-products scope", () => {
  const route = readFileSync("app/api/certified-sales-partner/links/route.ts", "utf8");
  assert.match(route, /product_key: l\.productKey/);
  const view = readFileSync("lib/certified-sales-partner/portal-view.ts", "utf8");
  assert.match(view, /productKey:/);
});
