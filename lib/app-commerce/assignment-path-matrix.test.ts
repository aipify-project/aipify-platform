import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CAPACITY_AUTHORITY_EXECUTABLE,
  COMMERCIAL_ASSIGNMENT_PATH_MATRIX,
} from "./assignment-path-matrix";
import { pickBestInvoiceAddress } from "./invoice-address-from-payment-events";
import {
  AGENT2_COMMERCIAL_READ_CONTRACT_ID,
  emptyAgent2CommercialReadModel,
} from "./agent2-commercial-read-contract";

function main() {
  assert.ok(COMMERCIAL_ASSIGNMENT_PATH_MATRIX.length >= 8);
  const ids = new Set(COMMERCIAL_ASSIGNMENT_PATH_MATRIX.map((r) => r.id));
  assert.ok(ids.has("new_customer_manual_plan"));
  assert.ok(ids.has("lifetime_duration_change_legacy"));
  assert.ok(ids.has("verified_purchase_sales_partner"));
  assert.ok(ids.has("enforcement_install_domain"));
  assert.ok(ids.has("enforcement_user_invite"));

  assert.equal(CAPACITY_AUTHORITY_EXECUTABLE.table, "public.plans");

  const assignSql = readFileSync(
    join(
      process.cwd(),
      "supabase/migrations/20261934100000_platform_portal_customer_commercial_plan.sql",
    ),
    "utf8",
  );
  assert.match(assignSql, /set_platform_portal_customer_commercial_plan/);
  assert.match(assignSql, /max_users = coalesce\(v_plan\.max_users, s\.max_users\)/);

  const yesG = readFileSync(
    join(
      process.cwd(),
      "supabase/migrations/candidates/20261205020000_subscription_product_package_duration_separation_v1.sql",
    ),
    "utf8",
  );
  assert.match(yesG, /product_package_key/);
  assert.match(yesG, /_resolve_product_package_capacity/);
  assert.match(yesG, /DO NOT APPLY/);

  const seed = readFileSync(
    join(
      process.cwd(),
      "docs/platform/sql-candidates/staging_yes_e_synthetic_starter_111_seed_v1.sql",
    ),
    "utf8",
  );
  assert.match(seed, /auedugihkduoaikfusqe/);
  assert.match(seed, /a1111111-e111-4111-8111-111111111102/);

  // Partial Stripe address must never be quality=registered
  const partial = pickBestInvoiceAddress({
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
  assert.equal(partial.quality, "partial");
  assert.notEqual(partial.quality, "registered");

  const empty = emptyAgent2CommercialReadModel();
  assert.equal(empty.contractId, AGENT2_COMMERCIAL_READ_CONTRACT_ID);
  assert.equal(empty.licenseEntitlements.lockoutOnOverCapacity, false);

  console.log("assignment-path-matrix.test.ts: ok");
}

main();
