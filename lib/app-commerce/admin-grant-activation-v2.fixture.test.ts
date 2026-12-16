/**
 * Synthetic fixtures for Admin License Complete Activation V2.
 * No real customer grants. No Stripe. No Production writes.
 */
import assert from "node:assert/strict";
import {
  buildAdminGrantCatalog,
  resolveAdminGrantPlans,
} from "./admin-grant-from-registry";
import { buildUnifiedCatalog } from "@/lib/product-catalog/merge";
import { CANONICAL_PRODUCT_REGISTRY } from "@/lib/product-catalog/registry";
import { buildCustomerProductTruthBundle } from "@/lib/platform-portal/customer-product-truth";
import type { PlatformPortalCustomerDetail } from "@/lib/platform-portal/types";
import { isKompisBedriftActivateOwnerAuthorized } from "@/lib/platform-portal/kompis-bedrift-activation";
import { ADMIN_COMMERCIAL_PROVISION_EXECUTE_ENABLED } from "./admin-commercial-provisioning";

assert.equal(ADMIN_COMMERCIAL_PROVISION_EXECUTE_ENABLED, true);

{
  const catalog = buildAdminGrantCatalog({ locale: "en" });
  const bedrift = catalog.products.find((p) => p.productKey === "kompis_bedrift");
  assert.ok(bedrift);
  assert.equal(bedrift.eligibility.status, "grantable");
  const starter = bedrift.plans.find((p) => p.planKey === "starter");
  assert.ok(starter, "Buddy Business must expose Starter");
  assert.match(starter.label, /starter/i);
  assert.equal(starter.capacity, 5);
  assert.equal(starter.capacityUnit, "employees");
  assert.equal(
    bedrift.plans.some((p) => /standard/i.test(p.planKey) || /standard/i.test(p.label)),
    false,
    "Buddy Business must not show Standard as a plan",
  );
}

{
  // Synthetic registry product appears in admin catalog automatically.
  const syntheticKey = "synthetic_admin_grant_fixture_v2";
  const catalog = buildAdminGrantCatalog({
    locale: "en",
    syntheticProducts: [
      {
        productKey: syntheticKey,
        sku: "AIP-SYNTH-V2",
        category: "addons",
        defaultAppPublished: false,
        defaultSaleEligible: false,
        moduleKey: syntheticKey,
        openHref: null,
        logoSrc: null,
        heroImagePath: null,
        accent: "violet",
        letter: "S",
        copy: {
          en: {
            title: "Synthetic Fixture Pack",
            tagline: "Test only",
            description: "Synthetic discovery product — never Production.",
            localeApproved: true,
          },
          no: {
            title: "Synthetic Fixture Pack",
            tagline: "Test only",
            description: "Synthetic discovery product — never Production.",
            localeApproved: true,
          },
          sv: {
            title: "Synthetic Fixture Pack",
            tagline: "Test only",
            description: "Synthetic discovery product — never Production.",
            localeApproved: true,
          },
          da: {
            title: "Synthetic Fixture Pack",
            tagline: "Test only",
            description: "Synthetic discovery product — never Production.",
            localeApproved: true,
          },
          pl: {
            title: "Synthetic Fixture Pack",
            tagline: "Test only",
            description: "Synthetic discovery product — never Production.",
            localeApproved: true,
          },
          uk: {
            title: "Synthetic Fixture Pack",
            tagline: "Test only",
            description: "Synthetic discovery product — never Production.",
            localeApproved: true,
          },
          es: {
            title: "Synthetic Fixture Pack",
            tagline: "Test only",
            description: "Synthetic discovery product — never Production.",
            localeApproved: true,
          },
        },
      },
    ],
  });
  const found = catalog.products.find((p) => p.productKey === syntheticKey);
  assert.ok(found);
  assert.equal(found.synthetic, true);
  // Synthetic keys are not in shared Core admin-grant policy — not grantable.
  assert.equal(found.eligibility.status, "not_applicable");
}

{
  // Product Layers include all registry products for a synthetic customer detail.
  const detail: PlatformPortalCustomerDetail = {
    customer: {
      id: "00000000-0000-4000-8000-000000000099",
      companyId: "00000000-0000-4000-8000-000000000098",
      name: "Fixture Org",
      legalName: "Fixture Org AS",
      slug: "fixture-org",
      organizationNumber: "000",
      status: "active",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      requiresAttention: false,
      primaryContactName: null,
      primaryContactEmail: null,
      primaryContactPhone: null,
      customerNumber: null,
    },
    commercial: {
      lifetime: false,
      subscriptionStatus: "active",
      planName: "Starter",
      trialStartsAt: null,
      trialEndsAt: null,
      currentPeriodStartsAt: null,
      currentPeriodEndsAt: null,
      partnerAttributed: false,
      partnerName: null,
    },
    usage: {
      memberCount: 0,
      activeLicenseCount: 0,
      totalLicenseCount: 0,
      domainCount: 0,
      installationCount: 0,
      openSupportCount: 0,
    },
    licenses: [],
    domains: [],
    entitlements: [],
    metadata: { generatedAt: "2026-12-16T00:00:00.000Z" },
  };
  const registryProducts = CANONICAL_PRODUCT_REGISTRY.map((p) => ({
    productKey: p.productKey,
    title: p.copy.en?.title ?? p.productKey,
    moduleKey: p.moduleKey,
  }));
  const bundle = buildCustomerProductTruthBundle({
    detail,
    websiteKompis: null,
    registryProducts,
  });
  assert.ok(bundle.layers.length >= registryProducts.length);
  assert.ok(bundle.layers.some((r) => r.productKey === "app_license"));
  assert.ok(bundle.layers.some((r) => r.productKey === "kompis_bedrift"));
  assert.ok(bundle.layers.some((r) => r.productKey === "faq_space_pack"));
}

{
  // No named-customer allowlist required for Assign license authorization model.
  assert.equal(
    isKompisBedriftActivateOwnerAuthorized("32d748eb-9a66-4174-a416-18a813610d3e"),
    true,
  );
}

{
  const unified = buildUnifiedCatalog({ locale: "en", coreProducts: [] });
  const bedrift = unified.find((p) => p.productKey === "kompis_bedrift");
  assert.ok(bedrift);
  const plans = resolveAdminGrantPlans(bedrift, "en");
  assert.equal(plans[0]?.planKey, "starter");
  assert.match(plans[0]?.label ?? "", /starter/i);
}

console.log("admin-grant-activation-v2.fixture.test.ts: OK");
