import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CicConnectionRecord } from "@/lib/commerce-integration-center/connection-model";
import {
  AIPIFY_BOOKING_PRODUCT_KEY,
  AIPIFY_RENTAL_PRODUCT_KEY,
  BOOKING_STRIPE_LIVE_REGISTRY,
  RENTAL_STRIPE_LIVE_REGISTRY,
  MERCHANT_PAYMENT_POLICY,
  CHECKOUT_OPEN_FOR_BOOKING_RENTAL,
  V5_COMPLETION_CONTRACT,
  runV5NonProductionRuntimeVerification,
  buildKompisReceptionistCapabilityHandoff,
  buildPageStudioAgent4Handoff,
  buildCommercialAgent1Handoff,
  buildAgent3CommsHandoff,
  connectHealthMatrix,
  listExternalCalendarAdapterStatuses,
  listUpgradePathways,
  activateEntitlementFromVerifiedPrice,
  evaluateWordpressInstallConnectReadiness,
  evaluateShopifyWooConnectPipeline,
  revokeConnectConnection,
  buildInboundAssistantConnectionHandoff,
} from "./index";

function fixtureConnection(overrides?: Partial<CicConnectionRecord>): CicConnectionRecord {
  const now = "2026-12-15T12:00:00.000Z";
  return {
    id: "conn_1",
    tenantId: "ten_1",
    programId: "prog_1",
    providerId: "shopify",
    externalAccountId: "ext_1",
    externalAccountLabel: "Store",
    domain: "store.example",
    environment: "test",
    status: "connected",
    credentialRef: "vault:ref:1",
    scopes: ["read_products"],
    verifiedAt: now,
    lastSuccessAt: now,
    nextSyncAt: null,
    errorClass: null,
    syncCursor: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("Aipify Booking/Rental Final Operational Completion V5", () => {
  it("keeps checkout closed and merchant funds out of Aipify custody", () => {
    assert.equal(CHECKOUT_OPEN_FOR_BOOKING_RENTAL, false);
    assert.equal(MERCHANT_PAYMENT_POLICY.aipifyCollectsMerchantFunds, false);
    assert.equal(V5_COMPLETION_CONTRACT.checkoutOpenDefault, false);
    assert.equal(V5_COMPLETION_CONTRACT.parallelEnginesForbidden, true);
  });

  it("preserves 24 verified Booking/Rental LIVE Stripe price bindings", () => {
    assert.equal(BOOKING_STRIPE_LIVE_REGISTRY.length, 12);
    assert.equal(RENTAL_STRIPE_LIVE_REGISTRY.length, 12);
    const handoff = buildCommercialAgent1Handoff();
    assert.equal(handoff.bookingPriceCount, 12);
    assert.equal(handoff.rentalPriceCount, 12);
    assert.equal(handoff.checkoutOpen, false);
    assert.equal(handoff.rules.preserveAll24Bindings, true);
  });

  it("maps upgrade pathways without opening checkout", () => {
    const pathways = listUpgradePathways(AIPIFY_BOOKING_PRODUCT_KEY);
    assert.ok(pathways.length >= 1);
    assert.equal(pathways.every((p) => p.checkoutOpen === false), true);
    const activation = activateEntitlementFromVerifiedPrice({
      tenantId: "ten_v5",
      productKey: AIPIFY_RENTAL_PRODUCT_KEY,
      stripePriceId: RENTAL_STRIPE_LIVE_REGISTRY[0]!.priceId,
      subscriptionActive: true,
      expiresAtIso: null,
      operationalAcceptance: false,
    });
    assert.equal(activation.ok, true);
    if (activation.ok) {
      assert.equal(activation.entitlement.active, false);
      assert.equal(activation.checkoutOpen, false);
    }
  });

  it("runs non-production fixture runtime verification end-to-end", () => {
    const report = runV5NonProductionRuntimeVerification();
    assert.equal(report.mode, "fixture_memory");
    assert.equal(report.productionClaim, false);
    assert.equal(report.checkoutOpen, false);
    const failed = report.steps.filter((s) => !s.ok);
    assert.equal(
      report.passed,
      true,
      failed.map((s) => `${s.id}:${s.detail}`).join(" | "),
    );
  });

  it("exposes Kompis / Page Studio / A1 / A3 handoffs without auto-execution", () => {
    const kompis = buildKompisReceptionistCapabilityHandoff();
    assert.equal(kompis.rules.noInventedAvailability, true);
    assert.equal(kompis.rules.writesRequireAuthorization, true);
    assert.equal(kompis.executorAgent, 2);

    const pageStudio = buildPageStudioAgent4Handoff();
    assert.equal(pageStudio.rendererAgent, 4);
    assert.equal(pageStudio.rules.noStaticDemoAvailability, true);

    const a3 = buildAgent3CommsHandoff();
    assert.equal(a3.sendArmedDefault, false);
    assert.equal(a3.rules.noWebsiteKompisPublicChainEdits, true);
  });

  it("keeps Connect Shopify/Woo/WP ready and Wix fail-closed", () => {
    const wp = evaluateWordpressInstallConnectReadiness({
      installationId: "inst_1",
      domainVerified: true,
      entitlementActive: true,
    });
    assert.equal(wp.ok, true);

    const shopify = evaluateShopifyWooConnectPipeline({
      providerId: "shopify",
      oauthCompleted: true,
      credentialRef: "vault:ref:1",
      vaultTestPassed: true,
      liveCredentialsAuthorized: false,
    });
    assert.equal(shopify.robotsActivated, false);

    const health = connectHealthMatrix({
      bookingEntitlement: {
        tenantId: "ten_1",
        productKey: AIPIFY_BOOKING_PRODUCT_KEY,
        tier: "solo",
        active: true,
        maxObjects: 5,
        expiresAtIso: null,
        stripePriceId: null,
        stripeProductId: null,
      },
      rentalEntitlement: {
        tenantId: "ten_1",
        productKey: AIPIFY_RENTAL_PRODUCT_KEY,
        tier: "solo",
        active: true,
        maxObjects: 5,
        expiresAtIso: null,
        stripePriceId: null,
        stripeProductId: null,
      },
      role: "owner",
    });
    assert.ok(health.providers.length > 0);
    assert.equal(health.wix.caseId, "3000519850");
    assert.equal(health.wix.liveActivationAuthorized, false);
    const wixRow = health.providers.find((p) => p.provider === "wix");
    assert.equal(wixRow?.status, "degraded");

    const inbound = buildInboundAssistantConnectionHandoff();
    assert.equal(inbound.access.noServiceRoleKeys, true);
    assert.equal(inbound.access.noDirectDatabaseAccess, true);
    assert.equal(inbound.oauth.publicChatgptAppRegistration, false);

    const revoked = revokeConnectConnection({
      connection: fixtureConnection(),
      expectedTenantId: "ten_1",
    });
    assert.equal(revoked.ok, true);
    if (revoked.ok) assert.equal(revoked.status, "revoked");
  });

  it("lists external calendar adapters without inventing live sync", () => {
    const adapters = listExternalCalendarAdapterStatuses();
    assert.equal(adapters.length, 3);
    assert.equal(
      adapters.every((a) => a.syncState === "not_configured" && a.connected === false),
      true,
    );
  });
});
