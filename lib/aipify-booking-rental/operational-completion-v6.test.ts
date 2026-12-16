import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  V6_SQL_ARTIFACTS,
  V6_OPERATIONAL_COMPLETION_CONTRACT,
  V6_OVERLAP_SQL_OWNER_YES_TOKEN,
  buildV6OperationalSnapshot,
  buildRentalCenterResponse,
  buildAgent1PurchaseMenuActivationContract,
  resolveProductMenuAccess,
  buildInactiveEntitlement,
  CHECKOUT_OPEN_FOR_BOOKING_RENTAL,
  BOOKING_STRIPE_LIVE_REGISTRY,
  RENTAL_STRIPE_LIVE_REGISTRY,
  AIPIFY_BOOKING_PRODUCT_KEY,
  AIPIFY_RENTAL_PRODUCT_KEY,
} from "./index";
import { BOOKING_DURABLE_SAFETY_VERIFIED } from "@/lib/appointment-booking-engine/v2/types";

function sha256File(relPath: string): string {
  const buf = readFileSync(relPath);
  return createHash("sha256").update(buf).digest("hex");
}

describe("V6 operational completion gates", () => {
  it("keeps checkout closed after Production overlap SQL verified", () => {
    assert.equal(CHECKOUT_OPEN_FOR_BOOKING_RENTAL, false);
    assert.equal(BOOKING_DURABLE_SAFETY_VERIFIED, true);
    assert.equal(V6_OPERATIONAL_COMPLETION_CONTRACT.checkoutOpenDefault, false);
    assert.equal(V6_OPERATIONAL_COMPLETION_CONTRACT.productionOverlapSqlApplied, true);
    assert.equal(V6_SQL_ARTIFACTS.applied, true);
  });

  it("preserves 24 Stripe bindings and marks all lanes non-operational", () => {
    assert.equal(BOOKING_STRIPE_LIVE_REGISTRY.length, 12);
    assert.equal(RENTAL_STRIPE_LIVE_REGISTRY.length, 12);
    const snap = buildV6OperationalSnapshot();
    assert.equal(snap.checkoutOpen, false);
    assert.equal(snap.lanes.every((l) => l.flags.OPERATIONAL === false), true);
    assert.equal(snap.lanes.every((l) => l.flags.OVERALL_COMPLETE === false), true);
  });

  it("rental center reports fixture mode without inventing entitlement", () => {
    const center = buildRentalCenterResponse();
    assert.equal(center.found, true);
    assert.equal(center.entitlementActive, false);
    assert.equal(center.runtimeMode, "fixture");
    assert.equal(center.stats.activeReservations, 0);
  });

  it("verifies overlap SQL candidate bytes match stamped SHA256", () => {
    assert.equal(sha256File(V6_SQL_ARTIFACTS.forwardPath), V6_SQL_ARTIFACTS.forwardSha256);
    assert.equal(sha256File(V6_SQL_ARTIFACTS.rollbackPath), V6_SQL_ARTIFACTS.rollbackSha256);
    assert.equal(sha256File(V6_SQL_ARTIFACTS.verifyPath), V6_SQL_ARTIFACTS.verifySha256);
  });

  it("records honored Production overlap YES token and applied artifacts", () => {
    assert.equal(
      V6_OVERLAP_SQL_OWNER_YES_TOKEN,
      "YES_BOOKING_RENTAL_V6_OVERLAP_SAFETY_SQL_PRODUCTION_CORE_AIPIFY_GROUP_AS",
    );
    assert.equal(V6_SQL_ARTIFACTS.ownerYesToken, V6_OVERLAP_SQL_OWNER_YES_TOKEN);
    assert.equal(V6_SQL_ARTIFACTS.applied, true);
    assert.equal(V6_OPERATIONAL_COMPLETION_CONTRACT.nonProductionOverlapVerified, true);
  });

  it("coordinates A1 purchase→menu without opening checkout or inventing access", () => {
    const contract = buildAgent1PurchaseMenuActivationContract();
    assert.equal(contract.checkoutOpen, false);
    assert.equal(contract.durableOverlapVerified, true);
    assert.equal(contract.stripeBindings.total, 24);
    assert.equal(contract.stripeBindings.preserveAll24, true);
    assert.equal(contract.stripeBindings.registryOk, true);
    assert.ok(contract.blockers.includes("checkout_closed"));
    assert.ok(!contract.blockers.includes("production_overlap_sql_unverified"));

    const bookingMenu = resolveProductMenuAccess({
      entitlement: buildInactiveEntitlement({
        tenantId: "t1",
        productKey: AIPIFY_BOOKING_PRODUCT_KEY,
      }),
    });
    assert.equal(bookingMenu.href, "/app/appointments");
    assert.equal(bookingMenu.accessMode, "setup_locked");

    const rentalMenu = resolveProductMenuAccess({
      entitlement: buildInactiveEntitlement({
        tenantId: "t1",
        productKey: AIPIFY_RENTAL_PRODUCT_KEY,
      }),
    });
    assert.equal(rentalMenu.href, "/app/rental");
    assert.equal(rentalMenu.accessMode, "setup_locked");
  });
});
