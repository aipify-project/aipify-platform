import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = readFileSync(
  join(process.cwd(), "lib/app-commerce/commercial-panel-access.ts"),
  "utf8",
);

const cached = src.slice(src.indexOf("resolveCommercialPanelAccessCached"));
const commercialCallIdx = cached.indexOf("resolveCommercialLane(supabase)");
const portalCallIdx = cached.indexOf("resolvePartnersPortalServerAccess()");
assert.ok(commercialCallIdx > 0, "must read commercial license lane");
assert.ok(portalCallIdx > 0, "must keep CSP/growth fallback");
assert.ok(
  commercialCallIdx < portalCallIdx,
  "commercial license SoR must be started before partners portal gate",
);
assert.match(src, /authorizedSources/);
assert.match(src, /partners_portal_temporarily_unavailable/);
assert.match(
  src,
  /Definitive commercial unlicensed \(resolved Core read\) must not be masked/,
);
assert.ok(
  src.indexOf('commercialLane.entitlementState === "UNLICENSED"') <
    src.indexOf("partners_portal_temporarily_unavailable"),
  "definitive UNLICENSED must be checked before CSP unavailable masking",
);
assert.match(src, /commercial_license_not_operational/);
assert.match(src, /activeSellerCount/);
assert.match(src, /readTenantCommercialMembershipSummary/);
assert.match(src, /durable Aipify seller identity/);
assert.match(src, /TEMPORARILY_UNAVAILABLE/);
assert.match(src, /COMMERCIAL_LANE_TIMEOUT_MS = 10_000/);
assert.match(src, /COMMERCIAL_LANE_RETRY_REASONS/);
assert.match(src, /database_execution_error/);
assert.match(src, /COMMERCIAL_SOFT_WAIT_MS/);
assert.match(src, /prefer=auto: durable seller identity wins/);
assert.match(src, /buildSellerAllowed/);
assert.match(src, /buildMerchantSellerAllowed/);
assert.match(src, /readSellerAuthorizedCompaniesForPanel/);
assert.match(src, /seller_authorized_companies_temporarily_unavailable/);
assert.match(src, /cspUnauthorized/);
assert.match(src, /cspUnavailable/);
assert.match(src, /source: "tenant_seller"/);

const layout = readFileSync(
  join(process.cwd(), "app/app/sales-partner/layout.tsx"),
  "utf8",
);
assert.match(layout, /access\.source === "tenant_commercial"/);
assert.match(layout, /access\.source === "tenant_seller"/);
assert.match(layout, /isSalesPartnerInviteAcceptSurface/);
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
assert.match(productsPanel, /productsCreateCta/);

const productsRoute = readFileSync(
  join(process.cwd(), "app/api/app/sales-partner/products/route.ts"),
  "utf8",
);
assert.match(productsRoute, /loadTenantCommercialProductCatalog/);
assert.match(productsRoute, /excludes_aipify_subscription_catalog/);
assert.doesNotMatch(productsRoute, /loadAppCommerceCatalog/);

const catalogGuard = readFileSync(
  join(process.cwd(), "lib/sales-partner-commercial-product/tenant-product-catalog.ts"),
  "utf8",
);
assert.match(catalogGuard, /isAipifyCommercialSubscriptionProductKey/);
assert.match(catalogGuard, /empty_unconfigured/);

const materials = readFileSync(
  join(process.cwd(), "app/api/app/sales-partner/materials/route.ts"),
  "utf8",
);
assert.match(materials, /tenant_materials_unconfigured|tenant_materials_core/);
assert.match(materials, /tenant_commercial/);
assert.match(materials, /list_sales_partner_merchant_materials/);

const invite = readFileSync(
  join(process.cwd(), "app/api/app/sales-partner/sellers/invite/route.ts"),
  "utf8",
);
assert.match(invite, /seller_invite_writer_not_activated/);
assert.match(invite, /delivered: false/);

console.log("commercial-panel-access V24 contracts: ok");
