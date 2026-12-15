import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AIPIFY_BOOKING_PRODUCT_KEY,
  AIPIFY_RENTAL_PRODUCT_KEY,
  MERCHANT_PAYMENT_POLICY,
  assertCanEnableObject,
  assertBookingFreeOfRentalCollisions,
  assertRentalFreeOfBookingCollisions,
  applyRentalTransition,
  buildAgent1CatalogHandoff,
  buildCapacityCompanionInsight,
  channelAllows,
  createRentalReservationDraft,
  enableObjectsConcurrently,
  evaluateBookableConnectOperational,
  gateBookableConnectAction,
  independentConnectScopes,
  independentProductStates,
  mapPriceToEntitlement,
  resolvePageStudioMount,
  validateRegistryStructure,
  BOOKING_STRIPE_LIVE_REGISTRY,
  RENTAL_STRIPE_LIVE_REGISTRY,
  type BookableObject,
  type ProductEntitlementState,
} from "./index";

describe("Aipify Booking/Rental Enterprise E2E V4", () => {
  it("keeps merchant payment policy status-only", () => {
    assert.equal(MERCHANT_PAYMENT_POLICY.aipifyCollectsMerchantFunds, false);
    assert.equal(MERCHANT_PAYMENT_POLICY.aipifyStripeOnlyOwnSaas, true);
    assert.equal(MERCHANT_PAYMENT_POLICY.stripeConnectForRentals, false);
  });

  it("validates Stripe registry structure (12+12, annual 10x)", () => {
    const result = validateRegistryStructure();
    assert.equal(result.ok, true, result.issues.join(","));
    assert.equal(result.bookingCount, 12);
    assert.equal(result.rentalCount, 12);
  });

  it("denies sixth Solo object under concurrent enablement", () => {
    const entitlement: ProductEntitlementState = {
      tenantId: "ten_1",
      productKey: AIPIFY_BOOKING_PRODUCT_KEY,
      tier: "solo",
      active: true,
      maxObjects: 5,
      expiresAtIso: null,
      stripePriceId: BOOKING_STRIPE_LIVE_REGISTRY[0].priceId,
      stripeProductId: BOOKING_STRIPE_LIVE_REGISTRY[0].productId,
    };
    const candidates: BookableObject[] = Array.from({ length: 6 }, (_, i) => ({
      objectId: `obj_${i + 1}`,
      tenantId: "ten_1",
      productKey: AIPIFY_BOOKING_PRODUCT_KEY,
      canonicalResourceId: `res_${i + 1}`,
      title: `Room ${i + 1}`,
      status: "active",
      sharedAcrossProducts: false,
      industryLabelKey: null,
    }));
    const { accepted, denied } = enableObjectsConcurrently({
      entitlement,
      existing: [],
      candidates,
    });
    assert.equal(accepted.length, 5);
    assert.equal(denied.length, 1);
  });

  it("keeps Booking and Rental entitlements independent", () => {
    const states = independentProductStates({
      tenantId: "ten_1",
      bookingActive: true,
      rentalActive: false,
      bookingTier: "starter",
      rentalTier: "solo",
    });
    assert.equal(states.booking.active, true);
    assert.equal(states.rental.active, false);
    assert.equal(states.booking.productKey, AIPIFY_BOOKING_PRODUCT_KEY);
    assert.equal(states.rental.productKey, AIPIFY_RENTAL_PRODUCT_KEY);
  });

  it("blocks cross-product collision on shared canonical resource", () => {
    const objects: BookableObject[] = [
      {
        objectId: "b1",
        tenantId: "ten_1",
        productKey: AIPIFY_BOOKING_PRODUCT_KEY,
        canonicalResourceId: "cabin_a",
        title: "Cabin A booking",
        status: "active",
        sharedAcrossProducts: true,
        industryLabelKey: null,
      },
      {
        objectId: "r1",
        tenantId: "ten_1",
        productKey: AIPIFY_RENTAL_PRODUCT_KEY,
        canonicalResourceId: "cabin_a",
        title: "Cabin A rental",
        status: "active",
        sharedAcrossProducts: true,
        industryLabelKey: null,
      },
    ];
    const rental = createRentalReservationDraft({
      reservationId: "rr1",
      tenantId: "ten_1",
      assetObjectId: "r1",
      customerRef: "guest_1",
      startUtcIso: "2026-06-01T10:00:00.000Z",
      endUtcIso: "2026-06-03T10:00:00.000Z",
      idempotencyKey: "idem_1",
      correlationId: "corr_1",
    });
    const blocked = assertRentalFreeOfBookingCollisions({
      tenantId: "ten_1",
      objects,
      candidate: rental,
      bookingHolds: [
        {
          holdId: "hold_1",
          tenantId: "ten_1",
          objectId: "b1",
          canonicalResourceId: "cabin_a",
          startUtcIso: "2026-06-02T00:00:00.000Z",
          endUtcIso: "2026-06-04T00:00:00.000Z",
          status: "confirmed",
        },
      ],
    });
    assert.equal(blocked.ok, false);
    if (!blocked.ok) assert.equal(blocked.code, "cross_product_collision");

    const bookingBlocked = assertBookingFreeOfRentalCollisions({
      tenantId: "ten_1",
      objects,
      candidate: {
        holdId: "hold_2",
        tenantId: "ten_1",
        objectId: "b1",
        startUtcIso: "2026-06-01T12:00:00.000Z",
        endUtcIso: "2026-06-02T12:00:00.000Z",
        status: "held",
      },
      rentals: [
        {
          ...rental,
          status: "confirmed",
        },
      ],
    });
    assert.equal(bookingBlocked.ok, false);
  });

  it("runs rental lifecycle confirm → handover → in_use → returned → completed", () => {
    let reservation = createRentalReservationDraft({
      reservationId: "rr2",
      tenantId: "ten_1",
      assetObjectId: "r1",
      customerRef: "guest_2",
      startUtcIso: "2026-07-01T10:00:00.000Z",
      endUtcIso: "2026-07-05T10:00:00.000Z",
      idempotencyKey: "idem_2",
      correlationId: "corr_2",
    });
    for (const step of [
      { type: "request" as const },
      { type: "confirm" as const },
      { type: "prepare_handover" as const },
      { type: "start_use" as const },
      { type: "mark_returned" as const },
      { type: "complete" as const },
    ]) {
      const next = applyRentalTransition(reservation, step);
      assert.equal(next.ok, true, step.type);
      if (next.ok) reservation = next.reservation;
    }
    assert.equal(reservation.status, "completed");
  });

  it("maps A1 price handoff with verified Stripe registry (purchase still gated)", () => {
    const row = RENTAL_STRIPE_LIVE_REGISTRY[0];
    const result = mapPriceToEntitlement({
      tenantId: "ten_1",
      productKey: AIPIFY_RENTAL_PRODUCT_KEY,
      stripePriceId: row.priceId,
      subscriptionActive: true,
      expiresAtIso: null,
    });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.stripeVerified, true);
      assert.equal(result.purchaseActivated, false);
      assert.equal(result.entitlement.maxObjects, 5);
    }
    const handoff = buildAgent1CatalogHandoff();
    assert.equal(handoff.products.length, 2);
    assert.equal(handoff.stripeRegistryStatus.stripeVerified, true);
    assert.equal(handoff.stripeRegistryStatus.purchaseActivated, false);
  });

  it("gates Page Studio mount on entitlement", () => {
    const denied = resolvePageStudioMount({
      kind: "aipify_rental_inquiry",
      organizationId: "org_1",
      installationId: "inst_1",
      locale: "en",
      entitlementActive: false,
    });
    assert.equal(denied.ok, false);
    const ok = resolvePageStudioMount({
      kind: "aipify_rental_inquiry",
      organizationId: "org_1",
      installationId: "inst_1",
      locale: "en",
      entitlementActive: true,
    });
    assert.equal(ok.ok, true);
    if (ok.ok) assert.equal(ok.mountPath, "/embed/rental");
  });

  it("never grants merchant_payment_initiate on Connect channels", () => {
    assert.equal(
      channelAllows("partner_api", AIPIFY_RENTAL_PRODUCT_KEY, "merchant_payment_initiate"),
      false,
    );
    assert.equal(
      channelAllows("web_widget", AIPIFY_BOOKING_PRODUCT_KEY, "create_hold"),
      true,
    );
  });

  it("keeps Connect Direct ready with robots and durable claims off", () => {
    const booking: ProductEntitlementState = {
      tenantId: "ten_1",
      productKey: AIPIFY_BOOKING_PRODUCT_KEY,
      tier: "solo",
      active: true,
      maxObjects: 5,
      expiresAtIso: null,
      stripePriceId: null,
      stripeProductId: null,
    };
    const rental: ProductEntitlementState = {
      ...booking,
      productKey: AIPIFY_RENTAL_PRODUCT_KEY,
      active: false,
    };
    const scopes = independentConnectScopes({
      booking,
      rental,
      role: "owner",
    });
    assert.equal(scopes.bookingDirect.robotsActivated, false);
    assert.equal(scopes.bookingDirect.durablePersistenceVerified, false);
    assert.equal(scopes.bookingDirect.stages.readiness.ok, true);
    assert.equal(scopes.rentalDirect.entitlementActive, false);
    assert.ok(scopes.rentalDirect.blockedReasons.includes("entitlement_inactive"));

    const hold = gateBookableConnectAction({
      state: scopes.bookingDirect,
      channel: "web_widget",
      capability: "create_hold",
    });
    assert.equal(hold.ok, true);

    const shopify = evaluateBookableConnectOperational({
      mode: "booking_connect",
      entitlement: booking,
      role: "owner",
      credentialRef: null,
      cicProviderId: "shopify",
      oauthCompleted: false,
    });
    assert.ok(shopify.blockedReasons.includes("credential_missing"));
    assert.equal(shopify.stages.authorize.ok, false);
  });

  it("builds capacity companion insight with action recommendation", () => {
    const entitlement: ProductEntitlementState = {
      tenantId: "ten_1",
      productKey: AIPIFY_RENTAL_PRODUCT_KEY,
      tier: "solo",
      active: true,
      maxObjects: 5,
      expiresAtIso: null,
      stripePriceId: null,
      stripeProductId: null,
    };
    const objects: BookableObject[] = Array.from({ length: 5 }, (_, i) => ({
      objectId: `a${i}`,
      tenantId: "ten_1",
      productKey: AIPIFY_RENTAL_PRODUCT_KEY,
      canonicalResourceId: `c${i}`,
      title: `Asset ${i}`,
      status: "active" as const,
      sharedAcrossProducts: false,
      industryLabelKey: null,
    }));
    const insight = buildCapacityCompanionInsight({ entitlement, objects });
    assert.equal(insight.tone, "red");
    assert.ok(insight.recommendation.length > 0);
    const gate = assertCanEnableObject({
      entitlement,
      objects,
      candidate: {
        objectId: "a6",
        tenantId: "ten_1",
        productKey: AIPIFY_RENTAL_PRODUCT_KEY,
        canonicalResourceId: "c6",
        title: "Asset 6",
        status: "active",
        sharedAcrossProducts: false,
        industryLabelKey: null,
      },
    });
    assert.equal(gate.ok, false);
  });
});
