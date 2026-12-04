import assert from "node:assert/strict";
import {
  resolveSellerCapability,
  SELLER_RIGHTS_SURFACE,
} from "./seller-rights-matrix";

assert.equal(
  resolveSellerCapability({
    role: "merchant_owner_admin",
    programKind: "tenant_commercial",
    capability: "manage_sellers",
  }).allowed,
  true,
);

assert.equal(
  resolveSellerCapability({
    role: "merchant_seller",
    programKind: "tenant_commercial",
    capability: "configure_commission",
  }).allowed,
  false,
);

assert.equal(
  resolveSellerCapability({
    role: "merchant_seller",
    programKind: "tenant_commercial",
    capability: "view_own_commissions",
  }).allowed,
  true,
);

assert.equal(
  resolveSellerCapability({
    role: "growth_partner",
    programKind: "growth_partners_csp",
    capability: "manage_sellers",
  }).allowed,
  false,
);

assert.equal(
  resolveSellerCapability({
    role: "growth_partner",
    programKind: "growth_partners_csp",
    capability: "access_growth_partners_plane",
  }).allowed,
  true,
);

assert.equal(
  resolveSellerCapability({
    role: "dual_membership",
    programKind: "tenant_commercial",
    capability: "manage_sellers",
  }).reason,
  "dual_membership_requires_explicit_plane",
);

assert.equal(
  resolveSellerCapability({
    role: "merchant_seller",
    programKind: "tenant_commercial",
    capability: "view_own_sales",
    membershipActive: false,
  }).allowed,
  false,
);

assert.match(SELLER_RIGHTS_SURFACE.merchantAdminSellers, /^\/app\/sales-partner\//);
assert.match(SELLER_RIGHTS_SURFACE.growthPartnersOverview, /^\/platform\/sellers/);
assert.notEqual(
  SELLER_RIGHTS_SURFACE.merchantMaterials,
  SELLER_RIGHTS_SURFACE.growthPartnersMaterials,
);

console.log("seller-rights-matrix: ok");
