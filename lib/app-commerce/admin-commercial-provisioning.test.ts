import assert from "node:assert/strict";
import {
  ADMIN_COMMERCIAL_PROVISION_EXECUTE_ENABLED,
  buildAdminCommercialProvisionPlan,
  adminCommercialProvisionExecute,
  listAdminGrantCatalog,
} from "./admin-commercial-provisioning";
import {
  buildAdminGrantCatalog,
  createSyntheticAdminGrantFixtureProduct,
  adminGrantCatalogIncludesRegistryKey,
} from "./admin-grant-from-registry";
import { CANONICAL_PRODUCT_REGISTRY } from "@/lib/product-catalog/registry";
import {
  CUSTOMER_DOMAIN_LICENSE_PURCHASE_ALLOWED,
  decideDomainCapacityExpansion,
  DOMAIN_LICENSE_PURCHASE_CALLER_AUDIT,
} from "@/lib/domain-license/purchase-gate";
import { domainActionRefusal } from "@/lib/domain-license/action-guard";
import {
  decideExtraSiteFulfillment,
  EXTRA_SITE_CHECKOUT_ACTIVATED,
  prepareExtraSiteCheckout,
} from "@/lib/kompis-multi-website/extra-site-fulfillment";

assert.equal(CUSTOMER_DOMAIN_LICENSE_PURCHASE_ALLOWED, false);
assert.equal(domainActionRefusal("purchase_domain_license"), "payment_not_confirmed");
assert.ok(DOMAIN_LICENSE_PURCHASE_CALLER_AUDIT.length >= 4);

{
  const denied = decideDomainCapacityExpansion({
    organizationId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    quantity: 1,
    source: "verified_payment_fulfillment",
  });
  assert.equal(denied.ok, false);

  const paid = decideDomainCapacityExpansion({
    organizationId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    quantity: 1,
    source: "verified_payment_fulfillment",
    stripeInvoiceId: "in_1UhA4YJYPkrdM68V13P7M7DG",
  });
  assert.equal(paid.ok, true);

  const admin = decideDomainCapacityExpansion({
    organizationId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    quantity: 1,
    source: "platform_admin_provisioning",
    adminReason: "owner authorized test capacity",
  });
  assert.equal(admin.ok, true);
}

assert.equal(ADMIN_COMMERCIAL_PROVISION_EXECUTE_ENABLED, true);

{
  const catalog = listAdminGrantCatalog("en");
  assert.equal(catalog.source, "canonical_product_registry");
  assert.equal(catalog.registryProductCount, CANONICAL_PRODUCT_REGISTRY.length);
  assert.ok(catalog.products.length >= CANONICAL_PRODUCT_REGISTRY.length);
  // No hardcoded four-product UI list — registry drives discovery.
  assert.ok(catalog.products.length > 4);
  assert.ok(catalog.products.every((p) => typeof p.title === "string" && p.title.length > 0));
  assert.ok(catalog.products.some((p) => p.productKey === "kompis_bedrift"));
  assert.ok(catalog.products.some((p) => p.productKey === "faq_space_pack"));
  const bedrift = catalog.products.find((p) => p.productKey === "kompis_bedrift");
  assert.ok(bedrift);
  assert.equal(bedrift!.eligibility.status, "grantable");
  assert.ok(bedrift!.plans.length >= 4);
  assert.ok(bedrift!.plans.some((p) => p.capacity === 5));
  assert.ok(bedrift!.plans.some((p) => p.capacity === 100));
  const design = catalog.products.find((p) => p.productKey === "design_pack");
  assert.equal(design?.eligibility.status, "site_scoped");
  const faq = catalog.products.find((p) => p.productKey === "faq_space_pack");
  assert.equal(faq?.eligibility.status, "grantable");
  assert.ok(faq?.dependsOnProductKeys.includes("kompis_web"));
  for (const key of [
    "aipify_booking",
    "aipify_rental",
    "aipify_storage",
    "product_space_pack",
    "kompis_bedrift_extra_employee",
  ]) {
    const row = catalog.products.find((p) => p.productKey === key);
    assert.equal(row?.eligibility.status, "grantable", key);
  }
  const voice = catalog.products.find((p) => p.productKey === "aipify_voice");
  assert.equal(voice?.eligibility.status, "not_applicable");
}

{
  // Synthetic fixture discovery — never a Production product.
  const fixture = createSyntheticAdminGrantFixtureProduct();
  const withSyn = buildAdminGrantCatalog({
    locale: "en",
    syntheticProducts: [fixture],
  });
  assert.ok(withSyn.products.some((p) => p.productKey === fixture.productKey && p.synthetic));
  assert.equal(adminGrantCatalogIncludesRegistryKey(fixture.productKey), false);
  assert.equal(adminGrantCatalogIncludesRegistryKey("kompis_web"), true);
}

{
  const plan = buildAdminCommercialProvisionPlan({
    organizationId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    productKey: "sales_partner_commercial",
    planKey: "starter",
    licenseType: "admin_manual",
    capacity: 10,
    expiresAtIso: null,
    lifetime: false,
    reason: "internal validation plan",
    idempotencyKey: "idem-test-001",
    confirmation: true,
  });
  assert.ok(!("ok" in plan));
  if (!("ok" in plan)) {
    assert.equal(plan.dryRun, true);
    assert.equal(plan.executeEnabled, true);
    assert.equal(plan.createsRevenue, false);
    assert.equal(plan.executeBlockedReasons.length, 0);
    const exec = adminCommercialProvisionExecute(plan);
    assert.equal(exec.ok, true);
    if (exec.ok) {
      assert.equal(exec.createsRevenue, false);
      assert.equal(exec.coreArgs.p_product_key, "sales_partner_commercial");
      assert.equal(exec.coreArgs.p_license_type, "starter");
      assert.equal(exec.coreArgs.p_capacity, 10);
    }
  }
}

{
  const blocked = buildAdminCommercialProvisionPlan({
    organizationId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    productKey: "design_pack",
    planKey: "default",
    licenseType: "admin_manual",
    capacity: 1,
    expiresAtIso: null,
    lifetime: false,
    reason: "should not grant org-level design pack",
    idempotencyKey: "idem-design-001",
    confirmation: true,
  });
  assert.equal("ok" in blocked && blocked.ok === false, true);
}

{
  const sitePlan = buildAdminCommercialProvisionPlan({
    organizationId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    productKey: "design_pack",
    planKey: "default",
    licenseType: "admin_manual",
    capacity: 1,
    expiresAtIso: null,
    lifetime: false,
    reason: "site scoped design pack grant",
    idempotencyKey: "idem-design-site-001",
    confirmation: true,
    installationId: "bbbbbbbb-cccc-4ddd-8eee-ffffffffffff",
  });
  assert.ok(!("ok" in sitePlan));
  if (!("ok" in sitePlan)) {
    assert.equal(sitePlan.executeEnabled, true);
    assert.equal(sitePlan.installationId, "bbbbbbbb-cccc-4ddd-8eee-ffffffffffff");
    assert.equal(sitePlan.planeAction.rpc, "admin_provision_design_pack_site_entitlement");
  }
}

assert.equal(EXTRA_SITE_CHECKOUT_ACTIVATED, false);
{
  const prep = prepareExtraSiteCheckout({
    organizationId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    quantity: 1,
  });
  assert.equal(prep.ok, true);
  if (prep.ok) {
    assert.equal(prep.purchaseEnabled, false);
    assert.equal(prep.ordinaryMonthlyMajor, 599);
    assert.equal(prep.unitPriceMajor, 299.5);
  }
  const fulfill = decideExtraSiteFulfillment({
    organizationId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    quantity: 1,
    paymentRef: "pay_test",
    idempotencyKey: "k1",
    ordinaryMonthlyMajorAtQuote: 599,
    chargedUnitMajor: 299.5,
    currency: "NOK",
  });
  assert.equal(fulfill.ok, false);
  if (!fulfill.ok) assert.equal(fulfill.reason, "checkout_off");
}

console.log("admin-commercial-provisioning.test.ts: OK");
