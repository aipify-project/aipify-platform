import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const api = join(
  process.cwd(),
  "app/api/app/sales-partner/seller-commission-terms/reaccept/route.ts",
);
const sellerView = join(
  process.cwd(),
  "app/api/app/sales-partner/seller-commission-terms/seller-view/route.ts",
);
const panel = join(
  process.cwd(),
  "components/app/sales-partner-commercial/SellerCommissionTermsViewerPanel.tsx",
);
const landing = join(
  process.cwd(),
  "components/app/sales-partner-commercial/SalesPartnerRecruitmentLandingView.tsx",
);

assert.ok(existsSync(api));
assert.ok(existsSync(sellerView));
assert.ok(existsSync(panel));

const apiSrc = readFileSync(api, "utf8");
assert.match(apiSrc, /reaccept_seller_sales_partner_commission_terms|SELLER_COMMISSION_TERMS_CORE_RPCS\.reaccept/);
assert.match(apiSrc, /consent_required/);
assert.match(apiSrc, /Unauthorized/);
assert.match(apiSrc, /idempotency_required/);
assert.match(apiSrc, /normalizeTermsLocale/);
assert.doesNotMatch(apiSrc, /termsAccepted:\s*true\s*,\s*$/m);
assert.doesNotMatch(apiSrc, /requireReadyAppPortalContext/);

const viewSrc = readFileSync(sellerView, "utf8");
assert.match(viewSrc, /reacceptanceRequired/);
assert.match(viewSrc, /organizationId/);
assert.match(viewSrc, /programId/);
assert.doesNotMatch(viewSrc, /requireReadyAppPortalContext/);

const panelSrc = readFileSync(panel, "utf8");
assert.match(panelSrc, /seller-commission-terms\/reaccept/);
assert.match(panelSrc, /sellerCommissionTermsConsentLabel/);
assert.match(panelSrc, /checked=\{consent\}/);
assert.doesNotMatch(panelSrc, /useState\(true\).*consent|consent.*=.*true/);

const landingSrc = readFileSync(landing, "utf8");
assert.match(landingSrc, /model\.companyDisplayName/);
assert.doesNotMatch(landingSrc, />Aipify</);

console.log("seller-commission-terms-reaccept-route.contract.test.ts: ok");
