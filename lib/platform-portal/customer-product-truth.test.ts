import assert from "node:assert/strict";
import {
  buildActivatedServicesMetric,
  buildCustomerProductTruthBundle,
  buildModulesTruth,
  formatModulesMetric,
  shouldShowWebsiteKompisActivationShortcut,
} from "./customer-product-truth";
import type { PlatformPortalCustomerDetail } from "./types";

const emptyDetail: PlatformPortalCustomerDetail = {
  customer: {
    id: "cust-1",
    companyId: "co-1",
    name: "Example Org",
    legalName: "Example Org AS",
    slug: "example",
    organizationNumber: "123",
    status: "active",
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-06-01T00:00:00.000Z",
    requiresAttention: false,
    primaryContactName: null,
    primaryContactEmail: null,
    primaryContactPhone: null,
    customerNumber: null,
  },
  commercial: {
    lifetime: true,
    subscriptionStatus: "active",
    planName: "Business",
    trialStartsAt: null,
    trialEndsAt: null,
    currentPeriodStartsAt: null,
    currentPeriodEndsAt: null,
    partnerAttributed: false,
    partnerName: null,
  },
  usage: {
    memberCount: 2,
    activeLicenseCount: 1,
    totalLicenseCount: 1,
    domainCount: 1,
    installationCount: 1,
    openSupportCount: 0,
  },
  licenses: [
    {
      id: "lic-1",
      status: "active",
      productCode: "app_license",
      productName: "APP License",
      domain: "example.com",
      installId: "inst-1",
      maskedLicenseCode: null,
      provisioningStatus: "active",
      createdAt: null,
      activatedAt: null,
      expiresAt: null,
    },
  ],
  domains: [],
  entitlements: [],
  metadata: { generatedAt: "2026-11-27T12:00:00.000Z" },
};

{
  const modules = buildModulesTruth(emptyDetail);
  assert.equal(modules.available, false);
  assert.equal(modules.activeCount, null);
  assert.equal(formatModulesMetric(modules, "Not available"), "Not available");
}

{
  const withEntitlements: PlatformPortalCustomerDetail = {
    ...emptyDetail,
    entitlements: [
      {
        id: "ent-1",
        code: "website_kompis",
        name: "Website Kompis",
        status: "active",
        grantedAt: null,
        expiresAt: null,
      },
    ],
  };
  const modules = buildModulesTruth(withEntitlements);
  assert.equal(modules.available, true);
  assert.equal(modules.activeCount, 1);
  assert.equal(formatModulesMetric(modules, "Not available"), "1/1");
}

{
  const bundle = buildCustomerProductTruthBundle({
    detail: emptyDetail,
    websiteKompis: null,
  });
  assert.equal(bundle.appLicense.status, "active");
  assert.equal(bundle.websiteKompis.status, "not_entitled");
  assert.equal(bundle.kompisBedrift.status, "not_entitled");
  assert.equal(bundle.salesPartner.status, "not_entitled");
  assert.ok(Array.isArray(bundle.layers));
  assert.equal(bundle.layers.length, 4);
  assert.equal(bundle.modules.available, false);
  assert.equal(bundle.activatedServices.available, false);
  assert.equal(bundle.activatedServices.verifiedActiveCount, null);
}

{
  const bundle = buildCustomerProductTruthBundle({
    detail: emptyDetail,
    websiteKompis: null,
    salesPartnerLicense: { readState: "ready", status: "active", licenseLevelKey: "starter", maxActiveSellers: 10, activeSellerCount: 1 },
  });
  assert.equal(bundle.salesPartner.status, "active");
  assert.equal(bundle.activatedServices.available, true);
  assert.equal(bundle.activatedServices.verifiedActiveCount, 1);
}

{
  const bundle = buildCustomerProductTruthBundle({
    detail: emptyDetail,
    websiteKompis: null,
    licensedModuleKeys: ["website_kompis", "kompis_bedrift", "sales_partner_commercial"],
  });
  assert.equal(bundle.websiteKompis.status, "active");
  assert.equal(bundle.kompisBedrift.status, "active");
  assert.equal(bundle.salesPartner.status, "active");
  assert.equal(bundle.modules.available, true);
  assert.equal(bundle.modules.activeCount, 3);
}

{
  const bundle = buildCustomerProductTruthBundle({
    detail: emptyDetail,
    websiteKompis: null,
    licensedModuleKeys: ["kompis_bedrift"],
    moduleGrants: [
      {
        moduleKey: "kompis_bedrift",
        licensed: true,
        activatedAt: "2026-12-19T10:20:27.840Z",
        expiresAt: "2027-01-02T10:19:59.564Z",
        lifetime: false,
        licenseType: "admin_manual",
        capacity: 15,
      },
    ],
  });
  assert.equal(bundle.kompisBedrift.status, "trial");
  assert.equal(bundle.kompisBedrift.expiresAt, "2027-01-02T10:19:59.564Z");
  assert.equal(bundle.kompisBedrift.capacity, 15);
}

{
  const bundle = buildCustomerProductTruthBundle({
    detail: emptyDetail,
    websiteKompis: null,
    bedriftStatus: {
      customerId: "11111111-1111-4111-8111-111111111111",
      moduleKey: "kompis_bedrift",
      active: true,
      eligible: false,
      displayStatus: "active",
      reasons: [],
      subscription: null,
      existingActivation: {
        id: "571a7cb7-3cc5-4efe-bcd4-1073190b5e31",
        status: "enabled",
        licensed: true,
        enabled: true,
        activatedAt: "2026-12-16T00:00:00Z",
      },
      notes: {
        noMembershipDefault: true,
        noEmployeeKnowledgeAlias: true,
        grantsOnlyViaPlatformActivate: true,
      },
      activateAuthorized: true,
    },
    registryProducts: [
      { productKey: "kompis_bedrift", title: "Buddy Business", moduleKey: "kompis_bedrift" },
      { productKey: "faq_space_pack", title: "FAQ Space Pack", moduleKey: "faq_space_pack" },
    ],
  });
  assert.equal(bundle.kompisBedrift.status, "active");
  assert.ok(bundle.layers.some((r) => r.productKey === "kompis_bedrift" && r.status === "active"));
  assert.ok(bundle.layers.some((r) => r.productKey === "faq_space_pack" && r.status === "not_entitled"));
  assert.ok(bundle.layers.some((r) => r.productKey === "app_license"));
}

{
  assert.equal(shouldShowWebsiteKompisActivationShortcut(null), false);
  const activated = buildActivatedServicesMetric({
    websiteKompis: null,
    salesPartnerActive: true,
    bedriftEntitled: false,
  });
  assert.equal(activated.available, true);
  assert.equal(activated.verifiedActiveCount, 1);
  assert.equal(activated.semantics, "verified_product_activations");
}

console.log("customer-product-truth.test.ts: ok");
