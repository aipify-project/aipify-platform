import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = readFileSync(
  join(process.cwd(), "lib/app-commerce/commercial-panel-access.ts"),
  "utf8",
);

const body = src.slice(src.indexOf("export const resolveCommercialPanelAccess"));
const commercialIdx = body.indexOf("await readTenantCommercialLicenseForOwner");
const portalIdx = body.indexOf("await resolvePartnersPortalServerAccess");
assert.ok(commercialIdx > 0, "must read commercial license");
assert.ok(portalIdx > 0, "must keep CSP/growth fallback");
assert.ok(
  commercialIdx < portalIdx,
  "commercial license SoR must be evaluated before partners portal gate",
);
assert.match(src, /commercial_license_not_operational/);
assert.match(src, /activeSellerCount/);
assert.match(src, /Paid license present but not operational/);
assert.match(src, /Paid APP owners must never be trapped/);

const layout = readFileSync(
  join(process.cwd(), "app/app/sales-partner/layout.tsx"),
  "utf8",
);
assert.match(layout, /access\.source === "tenant_commercial"/);
assert.match(layout, /CspPortalSessionProvider/);

const page = readFileSync(
  join(process.cwd(), "app/app/sales-partner/sellers/page.tsx"),
  "utf8",
);
assert.match(page, /SalesPartnerSellersAdminPanel/);
assert.match(page, /activeSellerCount/);

const bindings = readFileSync(
  join(process.cwd(), "lib/app-portal/foundation-nav/bindings.ts"),
  "utf8",
);
assert.match(bindings, /salesPartnerSellers: "\/app\/sales-partner\/sellers"/);

const productsPanel = readFileSync(
  join(process.cwd(), "components/app/sales-partner-commercial/SalesPartnerProductAdminPanel.tsx"),
  "utf8",
);
assert.match(productsPanel, /AbortController/);

const productsRoute = readFileSync(
  join(process.cwd(), "app/api/app/sales-partner/products/route.ts"),
  "utf8",
);
assert.match(productsRoute, /CATALOG_READ_TIMEOUT_MS/);

console.log("commercial-panel-access V23 contracts: ok");
