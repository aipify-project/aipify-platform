import assert from "node:assert/strict";
import {
  ADMIN_COMMERCIAL_PROVISION_EXECUTE_ENABLED,
  buildAdminCommercialProvisionPlan,
  adminCommercialProvisionExecute,
} from "./admin-commercial-provisioning";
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

assert.equal(ADMIN_COMMERCIAL_PROVISION_EXECUTE_ENABLED, false);
{
  const plan = buildAdminCommercialProvisionPlan({
    organizationId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    productKey: "sales_partner_commercial",
    licenseType: "admin_manual",
    capacity: 10,
    expiresAtIso: null,
    lifetime: false,
    reason: "internal validation plan",
    idempotencyKey: "idem-1",
    confirmation: true,
  });
  assert.ok(!("ok" in plan));
  if (!("ok" in plan)) {
    assert.equal(plan.dryRun, true);
    assert.equal(plan.executeEnabled, false);
    assert.equal(plan.createsRevenue, false);
    assert.ok(plan.executeBlockedReasons.includes("execute_flag_disabled"));
  }
  assert.equal(adminCommercialProvisionExecute(plan as never).error, "execute_disabled");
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
