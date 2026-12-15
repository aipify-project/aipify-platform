import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  admitInboxEvent,
  advanceCicWizardStep,
  buildAgent1VerifiedPaymentHandoff,
  createCicWizardSession,
  getCicAdapter,
  isCicPhaseBWizardProvider,
  planProductImport,
  reconcileDualSourceSale,
  refreshWizardDisabledReason,
  verifyHmacSha256Hex,
} from "./index";
import { SHOPIFY_MOCK_PRODUCTS } from "./adapters/shopify";
import { WOOCOMMERCE_MOCK_PRODUCTS } from "./adapters/woocommerce";

assert.equal(isCicPhaseBWizardProvider("shopify"), true);
assert.equal(isCicPhaseBWizardProvider("stripe"), false);

let session = createCicWizardSession("shopify");
assert.equal(session.step, "select_account");
assert.equal(session.disabledReasonKey, null);
session = advanceCicWizardStep(session);
assert.equal(session.step, "review_permissions");
assert.equal(session.disabledReasonKey, "cicWizardBlockedNeedsScopes");
session = advanceCicWizardStep({ ...session, scopesReviewed: true });
assert.equal(session.step, "authorize");
assert.equal(session.disabledReasonKey, "cicWizardBlockedLoading");
assert.equal(session.authorizedVerified, false);
session = refreshWizardDisabledReason({
  ...session,
  liveAuthorizeAvailable: true,
  merchantConsentAck: true,
});
assert.equal(session.disabledReasonKey, "cicWizardBlockedNeedsServerAuth");
session = refreshWizardDisabledReason({
  ...session,
  liveAuthorizeAvailable: false,
});
assert.equal(session.disabledReasonKey, "cicWizardBlockedUnavailable");

async function main() {
const shopify = getCicAdapter("shopify");
assert.ok(shopify);
const mockPage = await shopify.listProducts({ cursor: null, mode: "mock" });
assert.equal(mockPage.evidence, "mock");
assert.equal(mockPage.items.length, SHOPIFY_MOCK_PRODUCTS.items.length);
await assert.rejects(
  () => shopify.listProducts({ cursor: null, mode: "live" }),
  /vault_bound_credentials/,
);
const liveHealthBlocked = await shopify.health({ mode: "live" });
assert.equal(liveHealthBlocked.ok, false);

const woo = getCicAdapter("woocommerce");
assert.ok(woo);
const wooPage = await woo.listProducts({ cursor: null, mode: "mock" });
assert.equal(wooPage.evidence, "mock");
assert.equal(wooPage.items.length, WOOCOMMERCE_MOCK_PRODUCTS.items.length);

const secret = "test-webhook-secret";
const rawBody = JSON.stringify({
  id: 42,
  financial_status: "paid",
  currency: "NOK",
  total_price: "100.00",
  created_at: "2026-12-05T00:00:00Z",
});
const sig = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
assert.equal(
  verifyHmacSha256Hex({
    rawBody,
    secret,
    signatureHeader: `sha256=${sig}`,
  }),
  true,
);
assert.equal(shopify.verifyEvent({ rawBody, secret, signatureHeader: sig }), true);

const forged = admitInboxEvent({
  connectionId: "conn_1",
  providerId: "shopify",
  providerEventId: "shopify_order_42",
  canonicalType: "order_paid",
  occurredAt: "2026-12-05T00:00:00Z",
  rawBody,
  signatureValid: false,
  seenKeys: new Set(),
  correlationId: "corr_1",
});
assert.equal(forged.ok, false);
if (!forged.ok) assert.equal(forged.reason, "invalid_signature");

const admitted = admitInboxEvent({
  connectionId: "conn_1",
  providerId: "shopify",
  providerEventId: "shopify_order_42",
  canonicalType: "order_paid",
  occurredAt: "2026-12-05T00:00:00Z",
  rawBody,
  signatureValid: true,
  seenKeys: new Set(),
  correlationId: "corr_1",
});
assert.equal(admitted.ok, true);

const dup = admitInboxEvent({
  connectionId: "conn_1",
  providerId: "shopify",
  providerEventId: "shopify_order_42",
  canonicalType: "order_paid",
  occurredAt: "2026-12-05T00:00:00Z",
  rawBody,
  signatureValid: true,
  seenKeys: new Set(["shopify::conn_1::shopify_order_42"]),
  correlationId: "corr_2",
});
assert.equal(dup.ok, false);

const candidate = mockPage.items[0]!;
const inserted = planProductImport({
  connectionId: "conn_1",
  providerId: "shopify",
  candidate,
  existing: null,
  preserveLocalOverrides: true,
});
assert.equal(inserted.action, "insert");

const existing =
  inserted.action === "insert"
    ? {
        ...inserted.product,
        localOverrides: { title: "Merchant override" },
      }
    : null;
assert.ok(existing);
const conflict = planProductImport({
  connectionId: "conn_1",
  providerId: "shopify",
  candidate: { ...candidate, sourceVersion: "mock-v2", title: "Changed" },
  existing,
  preserveLocalOverrides: true,
});
assert.equal(conflict.action, "conflict");

const hold = reconcileDualSourceSale([
  {
    providerId: "shopify",
    externalOrderId: "42",
    externalPaymentId: null,
    economicOrderId: "shopify:42",
    netEligibleMinor: 10000,
    currency: "NOK",
    paidCaptured: true,
  },
  {
    providerId: "stripe",
    externalOrderId: null,
    externalPaymentId: "pi_1",
    economicOrderId: "stripe:pi_1",
    netEligibleMinor: 10000,
    currency: "NOK",
    paidCaptured: true,
  },
]);
assert.equal(hold.outcome, "hold_review");

const merged = reconcileDualSourceSale([
  {
    providerId: "shopify",
    externalOrderId: "42",
    externalPaymentId: null,
    economicOrderId: "eco:42",
    netEligibleMinor: 10000,
    currency: "NOK",
    paidCaptured: true,
  },
  {
    providerId: "stripe",
    externalOrderId: null,
    externalPaymentId: "pi_1",
    economicOrderId: "eco:42",
    netEligibleMinor: 10000,
    currency: "NOK",
    paidCaptured: true,
  },
]);
assert.equal(merged.outcome, "single_canonical");
if (merged.outcome === "single_canonical") {
  assert.equal(merged.primaryProviderId, "shopify");
  assert.deepEqual(merged.linkedProviderIds, ["stripe"]);
}

const trackingDenied = buildAgent1VerifiedPaymentHandoff({
  ownerTenantId: "org_1",
  programId: "prog_1",
  providerId: "wordpress",
  providerStoreId: "site_1",
  providerEventId: "click_1",
  economicOrderId: "eco:x",
  billingPeriodId: null,
  paidCaptured: true,
  currency: "NOK",
  netEligibleMinor: 1000,
  salesLinkToken: null,
  sellerMembershipId: null,
  occurredAtIso: "2026-12-05T00:00:00Z",
  signatureValid: true,
  sourceIsPaymentAuthoritative: false,
});
assert.equal(trackingDenied.ok, false);

const handoff = buildAgent1VerifiedPaymentHandoff({
  ownerTenantId: "org_1",
  programId: "prog_1",
  providerId: "shopify",
  providerStoreId: "store_1",
  providerEventId: "shopify_order_42",
  economicOrderId: "shopify:42",
  billingPeriodId: null,
  paidCaptured: true,
  currency: "NOK",
  netEligibleMinor: 10000,
  salesLinkToken: "tok_1",
  sellerMembershipId: "mem_1",
  occurredAtIso: "2026-12-05T00:00:00Z",
  signatureValid: true,
  sourceIsPaymentAuthoritative: true,
});
assert.equal(handoff.ok, true);
if (handoff.ok) {
  assert.equal(handoff.event.contractId, "merchant_verified_payment_handoff_v1");
  assert.equal(handoff.event.provider, "shopify");
}

console.log("commerce-integration-center phase-b: ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
