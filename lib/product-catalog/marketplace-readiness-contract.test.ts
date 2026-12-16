import assert from "node:assert/strict";
import {
  AIPIFY_CATALOG_PROVIDER_ID,
  MARKETPLACE_READINESS_PREREQUISITES,
  emptyProviderScopedCatalogRead,
  toProviderScopedOfferRef,
} from "./marketplace-readiness-contract";

{
  const read = emptyProviderScopedCatalogRead({
    productOwnerProviderId: AIPIFY_CATALOG_PROVIDER_ID,
    sellingOrganizationId: null,
    individualSellerId: null,
    customerOrganizationId: null,
    commissionPayerProviderId: AIPIFY_CATALOG_PROVIDER_ID,
  });
  assert.equal(read.contractId, "aipify.catalog.provider_scoped.read.v1");
  assert.equal(read.marketplaceActivation, false);
  assert.equal(read.crossTenantDisclosureForbidden, true);
  assert.equal(read.defaultProviderId, "aipify");
  assert.equal(read.offers.length, 0);
}

{
  const offer = toProviderScopedOfferRef({
    productKey: "kompis_web",
    variantId: "standard",
    interval: "month",
    currency: "NOK",
    publication: "published",
    availability: "available",
    customerPurchaseEligible: true,
    sellerEligible: true,
    certificationRequired: true,
  });
  assert.equal(offer.providerId, AIPIFY_CATALOG_PROVIDER_ID);
  assert.equal(offer.eligibility.publication, "published");
  assert.notEqual(offer.eligibility.customerPurchaseEligible, undefined);
  assert.ok(MARKETPLACE_READINESS_PREREQUISITES.length >= 4);
}

console.log("marketplace-readiness-contract.test.ts: ok");
