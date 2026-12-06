import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import type { AppCommerceCatalog } from "@/lib/app-commerce/types";
import { SALES_PARTNER_STARTER_LIVE_BINDING } from "@/lib/app-commerce/stripe-retrieve";
import {
  AGENT3_PUBLIC_CHECKOUT_HANDOFF,
  AGENT4_SHOPIFY_BILLING_CHANNEL_CONTRACT,
  GLOBAL_CHECKOUT_MASTER_CONTRACT,
  GLOBAL_CHECKOUT_PACKAGE_MATRIX,
  createPublicCheckoutSession,
  decideActivationStep,
  getPackageDisplayReference,
  interpretPublicCheckoutReturn,
  isPublicCheckoutEnabled,
  listExpectedPurchasableOffers,
  preparePublicCheckout,
  resolvePublicCheckoutGate,
  type PublicCheckoutClientRequest,
} from "./index";

const emptyCatalog: AppCommerceCatalog = {
  source: "empty",
  checkoutEnabled: false,
  productionCheckoutClosed: true,
  products: [],
  blockers: [],
};

const starterCatalog: AppCommerceCatalog = {
  source: "core_rpc",
  checkoutEnabled: true,
  productionCheckoutClosed: true,
  blockers: [],
  products: [
    {
      productKey: "sales_partner_commercial",
      categoryId: "sales",
      publicationStatus: "published",
      purchasable: true,
      title: "Sales Partner",
      description: null,
      imagePath: null,
      features: [],
      prices: [
        {
          offerId: SALES_PARTNER_STARTER_LIVE_BINDING.offerId,
          productKey: "sales_partner_commercial",
          amount: 499,
          currency: "NOK",
          interval: "month",
          market: "NO",
          stripePriceId: SALES_PARTNER_STARTER_LIVE_BINDING.stripePriceId,
          trialDays: 0,
          variantKey: "starter",
          publicationStatus: "published",
          locales: {},
        },
      ],
    },
  ],
};

function paidReq(over: Partial<PublicCheckoutClientRequest> = {}): PublicCheckoutClientRequest {
  return {
    productFamily: "kompis_web",
    planKey: "standard",
    interval: "month",
    idempotencyKey: "idem-public-checkout-01",
    ...over,
  };
}

test("A: paid plan selection survives prepare fingerprint / cancel href", () => {
  for (const plan of ["standard", "pro"] as const) {
    const r = preparePublicCheckout(paidReq({ planKey: plan }), { catalog: emptyCatalog });
    assert.equal(r.ok, false);
    assert.equal(r.ok === false && r.error, "checkout_closed");
    assert.ok(r.ok === false && r.cancelHref?.includes(`plan=${plan}`));
    assert.ok(r.ok === false && r.cancelHref?.includes("interval=month"));
  }
  for (const plan of ["starter", "business", "professional", "enterprise"] as const) {
    const r = preparePublicCheckout(
      paidReq({ productFamily: "sales_partner_commercial", planKey: plan }),
      { catalog: emptyCatalog }
    );
    assert.equal(r.ok, false);
    assert.equal(r.ok === false && r.error, "checkout_closed");
    assert.ok(r.ok === false && r.cancelHref?.includes(`plan=${plan}`));
  }
});

test("B: free plan never creates payment session", () => {
  const r = preparePublicCheckout(paidReq({ planKey: "free" }), {
    catalog: emptyCatalog,
    gate: resolvePublicCheckoutGate({
      AIPIFY_PUBLIC_CHECKOUT_ENABLED: "1",
      AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED: "1",
      VERCEL_ENV: "production",
    }),
  });
  assert.equal(r.ok, true);
  if (!r.ok || r.status !== "redirect_free_registration") {
    assert.fail("expected free registration redirect");
  }
  assert.ok(r.href.includes("plan=free"));
  assert.equal(r.requiresCard, false);
});

test("C: manipulated amount / price / tenant / offer rejected; unpublished not purchasable", () => {
  assert.equal(
    preparePublicCheckout(paidReq({ clientClaimedAmount: 1 }), { catalog: starterCatalog }).ok ===
      false &&
      (preparePublicCheckout(paidReq({ clientClaimedAmount: 1 }), { catalog: starterCatalog }) as {
        error: string;
      }).error,
    "client_amount_rejected"
  );
  assert.equal(
    (
      preparePublicCheckout(paidReq({ clientClaimedStripePriceId: "price_x" }), {
        catalog: starterCatalog,
      }) as { error: string }
    ).error,
    "client_price_id_rejected"
  );
  assert.equal(
    (
      preparePublicCheckout(paidReq({ clientClaimedTenantId: "org_x" }), {
        catalog: starterCatalog,
      }) as { error: string }
    ).error,
    "client_tenant_rejected"
  );

  const openGate = resolvePublicCheckoutGate({
    NODE_ENV: "test",
    AIPIFY_PUBLIC_CHECKOUT_ENABLED: "1",
    AIPIFY_APP_COMMERCE_TEST_CHECKOUT: "1",
  });
  const unpublished = preparePublicCheckout(
    paidReq({ productFamily: "sales_partner_commercial", planKey: "business" }),
    { catalog: starterCatalog, gate: openGate }
  );
  assert.equal(unpublished.ok, false);
  assert.equal(unpublished.ok === false && unpublished.error, "offer_not_purchasable");
});

test("D: cancelled / unverified return never activates license; retry preserves intent", () => {
  const cancelled = interpretPublicCheckoutReturn({
    queryCheckout: "cancelled",
    querySessionId: "cs_test",
    paymentVerifiedFromWebhook: false,
  });
  assert.equal(cancelled.licenseActive, false);
  assert.equal(cancelled.status, "checkout_cancelled");

  const pending = interpretPublicCheckoutReturn({
    queryCheckout: "success",
    querySessionId: "cs_test",
    paymentVerifiedFromWebhook: false,
  });
  assert.equal(pending.licenseActive, false);

  const openGate = resolvePublicCheckoutGate({
    NODE_ENV: "test",
    AIPIFY_PUBLIC_CHECKOUT_ENABLED: "1",
    AIPIFY_APP_COMMERCE_TEST_CHECKOUT: "1",
  });
  const first = preparePublicCheckout(
    paidReq({ productFamily: "sales_partner_commercial", planKey: "starter" }),
    { catalog: starterCatalog, gate: openGate }
  );
  assert.equal(first.ok, true);
  if (!first.ok || first.status !== "session_prepared") {
    assert.fail("expected session_prepared");
  }
  assert.equal(first.checkoutUrl, null);
  assert.equal(first.intent.paymentConfirmed, false);

  const replay = preparePublicCheckout(
    paidReq({ productFamily: "sales_partner_commercial", planKey: "starter" }),
    {
      catalog: starterCatalog,
      gate: openGate,
      existingByIdempotency: {
        "idem-public-checkout-01": first.intent,
      },
    }
  );
  if (!replay.ok || replay.status !== "session_prepared") {
    assert.fail("expected replayed session_prepared");
  }
  assert.equal(replay.replayed, true);
});

test("E: verified payment still requires activation; duplicate attach blocked", () => {
  const verified = interpretPublicCheckoutReturn({
    queryCheckout: "success",
    paymentVerifiedFromWebhook: true,
  });
  assert.equal(verified.licenseActive, false);
  assert.equal(verified.status, "payment_received");

  const conflict = decideActivationStep({
    record: {
      purchaseRef: "pcr_abc",
      productFamily: "sales_partner_commercial",
      planKey: "starter",
      paymentVerified: true,
      stripeCustomerId: "cus_x",
      stripeSubscriptionId: "sub_x",
      stripeInvoiceId: "in_x",
      entitlementId: null,
      buyerKind: "existing_authenticated",
      emailVerified: false,
      profileComplete: false,
      organizationBound: false,
      status: "payment_received",
    },
    tokenValid: true,
    tokenExpired: false,
    emailControlProven: true,
    existingOrgAttachRequested: true,
    existingOrgAuthorized: false,
  });
  assert.equal(conflict.ok, false);
  assert.equal(conflict.ok === false && conflict.error, "activation_conflict");
});

test("F: existing org attach requires auth; unverified email blocks access", () => {
  const email = decideActivationStep({
    record: {
      purchaseRef: "pcr_abc",
      productFamily: "kompis_web",
      planKey: "standard",
      paymentVerified: true,
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      stripeInvoiceId: null,
      entitlementId: null,
      buyerKind: "new_customer",
      emailVerified: false,
      profileComplete: false,
      organizationBound: false,
      status: "payment_received",
    },
    tokenValid: true,
    tokenExpired: false,
    emailControlProven: false,
    existingOrgAttachRequested: false,
    existingOrgAuthorized: false,
  });
  assert.equal(email.ok, false);
  assert.equal(email.mayEnterApp, false);
});

test("G: capacity matrix 150/2500/10000 and 10/50/100/250", () => {
  assert.equal(getPackageDisplayReference("kompis_web", "free")?.capacity.value, 150);
  assert.equal(getPackageDisplayReference("kompis_web", "standard")?.capacity.value, 2500);
  assert.equal(getPackageDisplayReference("kompis_web", "pro")?.capacity.value, 10000);
  assert.equal(
    getPackageDisplayReference("sales_partner_commercial", "starter")?.capacity.value,
    10
  );
  assert.equal(
    getPackageDisplayReference("sales_partner_commercial", "business")?.capacity.value,
    50
  );
  assert.equal(
    getPackageDisplayReference("sales_partner_commercial", "professional")?.capacity.value,
    100
  );
  assert.equal(
    getPackageDisplayReference("sales_partner_commercial", "enterprise")?.capacity.value,
    250
  );
  assert.equal(GLOBAL_CHECKOUT_PACKAGE_MATRIX.length, 7);
});

test("H: Agent 3 i18n locales + error/status keys registered", () => {
  assert.deepEqual(
    [...AGENT3_PUBLIC_CHECKOUT_HANDOFF.i18n.locales],
    ["en", "no", "sv", "da", "pl", "uk", "es"]
  );
  assert.equal(
    AGENT3_PUBLIC_CHECKOUT_HANDOFF.i18n.errorKey("checkout_closed"),
    "publicCheckout.errors.checkout_closed"
  );
  for (const locale of AGENT3_PUBLIC_CHECKOUT_HANDOFF.i18n.locales) {
    const raw = readFileSync(join(process.cwd(), `locales/${locale}/marketing.json`), "utf8");
    const json = JSON.parse(raw) as {
      publicCheckout?: {
        errors?: Record<string, string>;
        status?: Record<string, string>;
      };
    };
    assert.ok(json.publicCheckout?.errors?.checkout_closed, `${locale} missing checkout_closed`);
    assert.ok(json.publicCheckout?.status?.activation_pending, `${locale} missing activation_pending`);
  }
});

test("I: Shopify/Stripe dual billing blocked; gates stay closed by default", () => {
  const dual = AGENT4_SHOPIFY_BILLING_CHANNEL_CONTRACT.doubleBillingGuard({
    stripeSubscriptionActive: true,
    shopifyBillingActive: true,
  });
  assert.equal(dual.allowed, false);
  const auth = AGENT4_SHOPIFY_BILLING_CHANNEL_CONTRACT.resolveAuthority({
    channel: "shopify_billing",
    existingAuthority: "stripe_direct",
  });
  assert.equal(auth.ok, false);
  assert.equal(isPublicCheckoutEnabled({}), false);
  assert.equal(resolvePublicCheckoutGate({ VERCEL_ENV: "production" }).publicCheckoutEnabled, false);
  assert.equal(GLOBAL_CHECKOUT_MASTER_CONTRACT.statuses.CHECKOUT_OPERATIONAL, false);
  assert.equal(GLOBAL_CHECKOUT_MASTER_CONTRACT.statuses.ECONOMIC_ACTIVATION, false);
  assert.equal(AGENT3_PUBLIC_CHECKOUT_HANDOFF.gates.purchaseCtaAllowed, false);
});

test("guest session factory returns URL when gate open + injected factory", async () => {
  const openGate = resolvePublicCheckoutGate({
    NODE_ENV: "test",
    AIPIFY_PUBLIC_CHECKOUT_ENABLED: "1",
    AIPIFY_APP_COMMERCE_TEST_CHECKOUT: "1",
  });
  const result = await createPublicCheckoutSession({
    request: paidReq({
      productFamily: "sales_partner_commercial",
      planKey: "starter",
      idempotencyKey: "idem-public-checkout-factory",
    }),
    catalog: starterCatalog,
    origin: "https://app.aipify.ai",
    gate: openGate,
    env: {
      NODE_ENV: "test",
      AIPIFY_PUBLIC_CHECKOUT_ENABLED: "1",
      AIPIFY_APP_COMMERCE_TEST_CHECKOUT: "1",
      STRIPE_SECRET_KEY: "sk_test_dummy",
    },
    createSession: async ({ intent }) => ({
      ok: true,
      demoMode: false,
      checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_factory",
      sessionId: "cs_test_factory",
      purchaseRef: intent.purchaseRef,
    }),
  });
  assert.equal(result.ok, true);
  if (!result.ok || result.status !== "session_prepared") {
    assert.fail("expected session_prepared with factory URL");
  }
  assert.equal(result.checkoutUrl, "https://checkout.stripe.com/c/pay/cs_test_factory");
  assert.equal(result.message, "checkout_session_created");
});

test("expected purchasable offers cover WK + SP capacities without hardcoding amounts", () => {
  const offers = listExpectedPurchasableOffers();
  assert.equal(offers.filter((o) => o.productFamily === "kompis_web").length, 4);
  assert.equal(offers.filter((o) => o.productFamily === "sales_partner_commercial").length, 8);
  assert.ok(offers.every((o) => o.expectedOfferId.includes(o.planKey)));
  assert.equal(
    offers.find((o) => o.planKey === "standard" && o.interval === "month")?.capacityValue,
    2500
  );
  assert.equal(
    offers.find((o) => o.planKey === "pro" && o.interval === "month")?.capacityValue,
    10000
  );
});

test("route wiring exists and does not open gates", () => {
  const session = readFileSync(
    join(process.cwd(), "app/api/public-checkout/session/route.ts"),
    "utf8"
  );
  const activation = readFileSync(
    join(process.cwd(), "app/api/public-checkout/activation/status/route.ts"),
    "utf8"
  );
  const webhook = readFileSync(join(process.cwd(), "app/api/webhooks/stripe/route.ts"), "utf8");
  assert.match(session, /createPublicCheckoutSession/);
  assert.match(session, /client_price_rejected/);
  assert.doesNotMatch(session, /AIPIFY_PUBLIC_CHECKOUT_ENABLED\s*=\s*["']1["']/);
  assert.match(activation, /paymentVerifiedFromWebhook: false/);
  assert.match(activation, /licenseActive/);
  assert.match(webhook, /maybeRecordGuestPublicCheckoutFromAuthorizedStripe/);
});
