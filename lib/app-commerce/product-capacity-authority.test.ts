import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CORE_PLAN_CAPACITY_SNAPSHOT,
  KOMPIS_BASE_PRODUCT_PACKAGE,
  LIFETIME_BUSINESS_CAPACITY_RETENTION_CAUSES,
  classifyCapacityUsage,
  resolveProductCapacityPackage,
} from "./product-capacity-authority";
import {
  AGENT2_COMMERCIAL_READ_CONTRACT_ID,
  KOMPIS_BASE_PACKAGE_CAPACITY,
  SALES_PARTNER_STARTER_SELLER_CAPACITY,
  emptyAgent2CommercialReadModel,
} from "./agent2-commercial-read-contract";
import { pickBestInvoiceAddress } from "./invoice-address-from-payment-events";

function main() {
  assert.equal(KOMPIS_BASE_PRODUCT_PACKAGE, "starter");
  assert.equal(CORE_PLAN_CAPACITY_SNAPSHOT.starter.max_users, 1);
  assert.equal(CORE_PLAN_CAPACITY_SNAPSHOT.starter.max_installations, 1);
  assert.equal(CORE_PLAN_CAPACITY_SNAPSHOT.business.max_users, 25);
  assert.equal(CORE_PLAN_CAPACITY_SNAPSHOT.lifetime.capacityMeaning, "not_a_product_package");

  const lifetime = resolveProductCapacityPackage({
    planKey: "lifetime",
    billingCycle: "lifetime",
  });
  assert.equal(lifetime.agreementDuration, "lifetime");
  assert.equal(lifetime.productCapacityPackage, "unknown");
  assert.equal(lifetime.lifetimeDoesNotImplyUnlimited, true);

  const lifetimeStarter = resolveProductCapacityPackage({
    planKey: "lifetime",
    billingCycle: "lifetime",
    explicitProductPackage: "starter",
  });
  assert.equal(lifetimeStarter.productCapacityPackage, "starter");
  assert.equal(lifetimeStarter.agreementDuration, "lifetime");

  const over = classifyCapacityUsage(5, 1);
  assert.equal(over.overCapacity, true);
  assert.equal(over.lockoutForbidden, true);

  assert.equal(KOMPIS_BASE_PACKAGE_CAPACITY.users, 1);
  assert.equal(SALES_PARTNER_STARTER_SELLER_CAPACITY.maxActiveSellers, 10);
  assert.equal(AGENT2_COMMERCIAL_READ_CONTRACT_ID, "agent2_commercial_subscription_read_v2");
  assert.equal(emptyAgent2CommercialReadModel().licenseEntitlements.lockoutOnOverCapacity, false);

  assert.ok(LIFETIME_BUSINESS_CAPACITY_RETENTION_CAUSES.includes("lifetime_provision_rpc_skips_max_columns"));

  const placeholder = pickBestInvoiceAddress({
    paymentProfile: {
      street: "Billing address pending",
      postalCode: "0000",
      city: "Oslo",
      country: "NO",
    },
    stripeCheckout: {
      street: null,
      postalCode: "5008",
      city: null,
      country: "NO",
    },
  });
  assert.equal(placeholder.source, "stripe_checkout_customer_details");
  assert.equal(placeholder.postalCode, "5008");
  assert.equal(placeholder.quality, "partial");

  const page = readFileSync(join(process.cwd(), "app/app/account/subscription/page.tsx"), "utf8");
  assert.match(page, /pickBestInvoiceAddress/);
  assert.match(page, /readStripeCheckoutCustomerAddress/);

  const assignSql = readFileSync(
    join(
      process.cwd(),
      "supabase/migrations/20261934100000_platform_portal_customer_commercial_plan.sql",
    ),
    "utf8",
  );
  assert.match(assignSql, /max_users = coalesce\(v_plan\.max_users, s\.max_users\)/);

  console.log("product-capacity-authority.test.ts: ok");
}

main();
