import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  resolveAppCommerceCheckoutGate,
  isStripeSecretTestMode,
  isStripeSecretLiveMode,
  isCommercePurchaseOrganizationAllowed,
  classifyStripeSecret,
  classifyStripeApiFailure,
  isProductionStripeLiveSecret,
  redactStripeSecrets,
} from "./checkout-policy";
import {
  evaluateProductionStarterLiveBindingProof,
  retrieveStripePriceProof,
  SALES_PARTNER_STARTER_LIVE_BINDING,
} from "./stripe-retrieve";
import { createAppCommerceCheckout } from "./create-commerce-checkout";
import { buildCommerceInvoiceReadModel } from "./invoices-read";
import { buildAppCommerceCatalog, findPublishedOffer } from "./published-catalog";
import { getCommerceSubscriptionChangePolicy } from "./subscription-change-policy";
import {
  buildPaymentWebhookPayload,
  resolveAipifyCustomerIdFromStripeObject,
} from "./webhook-customer";

const publishedBilling = {
  catalog_products: [
    {
      id: "website_kompis",
      product_key: "website_kompis",
      category: "kompis",
      name: "Buddy Web",
      published: true,
      publication_status: "published",
      purchasable: true,
      monthly: {
        offer_id: "offer_wk_month_nok",
        price_status: "published",
        amount: 2490,
        currency: "NOK",
        interval: "month",
        market: "NO",
        stripe_price_id: "price_test_month",
        trial_days: 0,
      },
      annual: {
        offer_id: "offer_wk_year_nok",
        price_status: "published",
        amount: 24900,
        currency: "NOK",
        interval: "year",
        market: "NO",
        stripe_price_id: "price_test_year",
        trial_days: 0,
      },
    },
  ],
};

const productionGate = resolveAppCommerceCheckoutGate({
  VERCEL_ENV: "production",
  AIPIFY_APP_COMMERCE_TEST_CHECKOUT: "1",
});
assert.equal(productionGate.checkoutEnabled, false);
assert.equal(productionGate.productionCheckoutClosed, true);

const testGate = resolveAppCommerceCheckoutGate({
  VERCEL_ENV: "preview",
  NODE_ENV: "development",
  AIPIFY_APP_COMMERCE_TEST_CHECKOUT: "1",
});
assert.equal(testGate.checkoutEnabled, true);

assert.equal(classifyStripeSecret("sk_live_123"), "sk_live");
assert.equal(classifyStripeSecret("rk_live_123"), "rk_live");
assert.equal(classifyStripeSecret("sk_test_123"), "sk_test");
assert.equal(classifyStripeSecret("rk_test_123"), "rk_test");
assert.equal(classifyStripeSecret("pk_live_123"), "pk");
assert.equal(classifyStripeSecret("pk_test_123"), "pk");
assert.equal(classifyStripeSecret("whsec_123"), "unknown");
assert.equal(classifyStripeSecret(undefined), "missing");
assert.equal(isStripeSecretTestMode("sk_test_123"), true);
assert.equal(isStripeSecretTestMode("rk_test_123"), true);
assert.equal(isStripeSecretTestMode("sk_live_123"), false);
assert.equal(isStripeSecretTestMode("rk_live_123"), false);
assert.equal(isStripeSecretLiveMode("sk_live_123"), true);
assert.equal(isStripeSecretLiveMode("rk_live_123"), true);
assert.equal(isStripeSecretLiveMode("sk_test_123"), false);
assert.equal(isStripeSecretLiveMode("rk_test_123"), false);
assert.equal(isStripeSecretLiveMode("pk_live_123"), false);
assert.equal(isProductionStripeLiveSecret("sk_live_123"), true);
assert.equal(isProductionStripeLiveSecret("rk_live_123"), true);
assert.equal(isProductionStripeLiveSecret("sk_test_123"), false);
assert.equal(isProductionStripeLiveSecret("rk_test_123"), false);
assert.equal(isProductionStripeLiveSecret("pk_live_123"), false);
assert.equal(isProductionStripeLiveSecret("not-a-key"), false);
assert.equal(redactStripeSecrets("key rk_live_abc123 failed"), "key [redacted] failed");
{
  const denied = classifyStripeApiFailure({
    status: 403,
    message:
      "The provided key 'rk_live_abc123' does not have the required permissions for this endpoint on account 'acct_x'. Having the permission 'rak_price_read' would allow this request to continue.",
  });
  assert.equal(denied.kind, "permission_denied");
  if (denied.kind === "permission_denied") {
    assert.equal(denied.missingPermission, "rak_price_read");
    assert.doesNotMatch(denied.message, /rk_live_/);
  }
}
assert.equal(
  isCommercePurchaseOrganizationAllowed("org-a", {
    AIPIFY_COMMERCE_PURCHASE_ALLOWED_ORGANIZATION_ID: "org-a",
  }),
  true,
);
assert.equal(
  isCommercePurchaseOrganizationAllowed("org-b", {
    AIPIFY_COMMERCE_PURCHASE_ALLOWED_ORGANIZATION_ID: "org-a",
  }),
  false,
);

const productionOwnerGate = resolveAppCommerceCheckoutGate({
  VERCEL_ENV: "production",
  AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED: "1",
  AIPIFY_APP_COMMERCE_TEST_CHECKOUT: "1",
});
assert.equal(productionOwnerGate.checkoutEnabled, true);

const starterLiveBilling = {
  catalog_products: [
    {
      id: "sales_partner_commercial",
      product_key: "sales_partner_commercial",
      category: "sales_partner",
      name: "Sales Partner",
      published: true,
      publication_status: "published",
      purchasable: true,
      monthly: {
        offer_id: SALES_PARTNER_STARTER_LIVE_BINDING.offerId,
        price_status: "published",
        amount: 49900,
        currency: "NOK",
        interval: "month",
        market: "NO",
        stripe_price_id: SALES_PARTNER_STARTER_LIVE_BINDING.stripePriceId,
        trial_days: 0,
      },
    },
  ],
};

const closedCatalog = buildAppCommerceCatalog({
  billing: publishedBilling,
  env: { VERCEL_ENV: "production" },
});
assert.equal(closedCatalog.checkoutEnabled, false);
assert.equal(closedCatalog.products[0]?.prices.length, 2);
assert.ok(findPublishedOffer(closedCatalog, "offer_wk_month_nok"));

const openCatalog = buildAppCommerceCatalog({
  billing: publishedBilling,
  env: { VERCEL_ENV: "preview", AIPIFY_APP_COMMERCE_TEST_CHECKOUT: "1" },
});
assert.equal(openCatalog.checkoutEnabled, true);

async function main() {
  const closedCheckout = await createAppCommerceCheckout({
    catalog: openCatalog,
    offerId: "offer_wk_month_nok",
    customerId: "00000000-0000-4000-8000-000000000001",
    organizationId: "00000000-0000-4000-8000-000000000099",
    successUrl: "https://example.com/ok",
    cancelUrl: "https://example.com/cancel",
    env: { VERCEL_ENV: "production", AIPIFY_APP_COMMERCE_TEST_CHECKOUT: "1", STRIPE_SECRET_KEY: "sk_test_x" },
  });
  assert.equal(closedCheckout.ok, false);
  if (!closedCheckout.ok) assert.equal(closedCheckout.error, "checkout_closed");

  const blockedExternal = await createAppCommerceCheckout({
    catalog: openCatalog,
    offerId: "offer_wk_month_nok",
    customerId: "00000000-0000-4000-8000-000000000001",
    organizationId: "00000000-0000-4000-8000-000000000099",
    successUrl: "https://example.com/ok",
    cancelUrl: "https://example.com/cancel",
    env: { VERCEL_ENV: "preview", AIPIFY_APP_COMMERCE_TEST_CHECKOUT: "1" },
  });
  assert.equal(blockedExternal.ok, true);
  if (blockedExternal.ok) {
    assert.equal(blockedExternal.demoMode, true);
    assert.equal(blockedExternal.reason, "stripe_test_credentials_missing");
  }

  // Global hasActivePaidSubscription must NOT block a different product.
  const crossProductAllowed = await createAppCommerceCheckout({
    catalog: openCatalog,
    offerId: "offer_wk_month_nok",
    customerId: "00000000-0000-4000-8000-000000000001",
    organizationId: "00000000-0000-4000-8000-000000000099",
    successUrl: "https://example.com/ok",
    cancelUrl: "https://example.com/cancel",
    hasActivePaidSubscription: true,
    hasActiveCommercialSalesPartnerLicense: true,
    activeBillableProductKeys: ["sales_partner_commercial"],
    env: { VERCEL_ENV: "preview", AIPIFY_APP_COMMERCE_TEST_CHECKOUT: "1" },
  });
  assert.equal(crossProductAllowed.ok, true);
  if (crossProductAllowed.ok) {
    assert.equal(crossProductAllowed.demoMode, true);
    assert.equal(crossProductAllowed.reason, "stripe_test_credentials_missing");
  }

  // Same product key → duplicate blocked.
  const sameProductBlock = await createAppCommerceCheckout({
    catalog: openCatalog,
    offerId: "offer_wk_month_nok",
    customerId: "00000000-0000-4000-8000-000000000001",
    organizationId: "00000000-0000-4000-8000-000000000099",
    successUrl: "https://example.com/ok",
    cancelUrl: "https://example.com/cancel",
    activeBillableProductKeys: ["website_kompis"],
    env: { VERCEL_ENV: "preview", AIPIFY_APP_COMMERCE_TEST_CHECKOUT: "1" },
  });
  assert.equal(sameProductBlock.ok, false);
  if (!sameProductBlock.ok) assert.equal(sameProductBlock.error, "active_subscription_exists");

  const unauthorizedProd = await createAppCommerceCheckout({
    catalog: openCatalog,
    offerId: "offer_wk_month_nok",
    customerId: "00000000-0000-4000-8000-000000000001",
    organizationId: "00000000-0000-4000-8000-000000000099",
    successUrl: "https://example.com/ok",
    cancelUrl: "https://example.com/cancel",
    env: {
      VERCEL_ENV: "production",
      AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED: "1",
      STRIPE_SECRET_KEY: "sk_live_x",
      AIPIFY_COMMERCE_PURCHASE_ALLOWED_ORGANIZATION_ID: "00000000-0000-4000-8000-000000000aaa",
    },
  });
  assert.equal(unauthorizedProd.ok, false);
  if (!unauthorizedProd.ok) assert.equal(unauthorizedProd.error, "purchase_not_authorized");

  const orgId = "00000000-0000-4000-8000-000000000099";
  const starterCatalog = buildAppCommerceCatalog({
    billing: starterLiveBilling,
    env: { VERCEL_ENV: "production", AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED: "1" },
  });
  const liveCheckoutEnv = {
    VERCEL_ENV: "production",
    AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED: "1",
    STRIPE_SECRET_KEY: "rk_live_x",
    AIPIFY_COMMERCE_PURCHASE_ALLOWED_ORGANIZATION_ID: orgId,
  };
  const liveCheckoutInput = {
    catalog: starterCatalog,
    offerId: SALES_PARTNER_STARTER_LIVE_BINDING.offerId,
    customerId: "00000000-0000-4000-8000-000000000001",
    organizationId: orgId,
    successUrl: "https://example.com/ok",
    cancelUrl: "https://example.com/cancel",
  };

  const closedWithoutFlag = await createAppCommerceCheckout({
    ...liveCheckoutInput,
    env: { VERCEL_ENV: "production", STRIPE_SECRET_KEY: "rk_live_x" },
  });
  assert.equal(closedWithoutFlag.ok, false);
  if (!closedWithoutFlag.ok) assert.equal(closedWithoutFlag.error, "checkout_closed");

  const restrictedTestRejected = await createAppCommerceCheckout({
    ...liveCheckoutInput,
    env: { ...liveCheckoutEnv, STRIPE_SECRET_KEY: "rk_test_x" },
  });
  assert.equal(restrictedTestRejected.ok, false);
  if (!restrictedTestRejected.ok) assert.equal(restrictedTestRejected.error, "stripe_live_required");

  const publishableRejected = await createAppCommerceCheckout({
    ...liveCheckoutInput,
    env: { ...liveCheckoutEnv, STRIPE_SECRET_KEY: "pk_live_x" },
  });
  assert.equal(publishableRejected.ok, false);
  if (!publishableRejected.ok) assert.equal(publishableRejected.error, "stripe_live_required");

  const unknownRejected = await createAppCommerceCheckout({
    ...liveCheckoutInput,
    env: { ...liveCheckoutEnv, STRIPE_SECRET_KEY: "not_a_stripe_key" },
  });
  assert.equal(unknownRejected.ok, false);
  if (!unknownRejected.ok) assert.equal(unknownRejected.error, "stripe_live_required");

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/v1/prices/")) {
      return new Response(
        JSON.stringify({
          error: {
            message:
              "The provided key 'rk_live_x' does not have the required permissions for this endpoint on account 'acct_x'. Having the permission 'rak_price_read' would allow this request to continue.",
          },
        }),
        { status: 403, headers: { "content-type": "application/json" } }
      );
    }
    throw new Error(`unexpected fetch ${url}`);
  }) as typeof fetch;

  const permissionDenied = await createAppCommerceCheckout({
    ...liveCheckoutInput,
    env: liveCheckoutEnv,
  });
  assert.equal(permissionDenied.ok, false);
  if (!permissionDenied.ok) {
    assert.equal(permissionDenied.error, "stripe_permission_denied");
    assert.match(permissionDenied.message, /rak_price_read/);
    assert.match(permissionDenied.message, /GET \/v1\/prices\/:id/);
    assert.doesNotMatch(permissionDenied.message, /rk_live_/);
  }

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/v1/prices/")) {
      return new Response(
        JSON.stringify({
          id: SALES_PARTNER_STARTER_LIVE_BINDING.stripePriceId,
          livemode: true,
          active: true,
          currency: "nok",
          unit_amount: 49900,
          type: "recurring",
          tax_behavior: "exclusive",
          product: SALES_PARTNER_STARTER_LIVE_BINDING.stripeProductId,
          recurring: { interval: "month", interval_count: 1 },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (url.includes("/v1/products/")) {
      return new Response(
        JSON.stringify({
          id: SALES_PARTNER_STARTER_LIVE_BINDING.stripeProductId,
          livemode: true,
          active: true,
          name: "Sales Partner Starter",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (url.includes("/v1/checkout/sessions")) {
      return new Response(
        JSON.stringify({
          error: {
            message:
              "The provided key 'rk_live_x' does not have the required permissions for this endpoint on account 'acct_x'. Having the permission 'rak_checkout_session_write' would allow this request to continue.",
          },
        }),
        { status: 403, headers: { "content-type": "application/json" } }
      );
    }
    throw new Error(`unexpected fetch ${url}`);
  }) as typeof fetch;

  const previousSecret = process.env.STRIPE_SECRET_KEY;
  process.env.STRIPE_SECRET_KEY = "rk_live_x";
  const checkoutPermissionDenied = await createAppCommerceCheckout({
    ...liveCheckoutInput,
    env: liveCheckoutEnv,
  });
  assert.equal(checkoutPermissionDenied.ok, false);
  if (!checkoutPermissionDenied.ok) {
    assert.equal(checkoutPermissionDenied.error, "stripe_permission_denied");
    assert.match(checkoutPermissionDenied.message, /POST \/v1\/checkout\/sessions/);
    assert.doesNotMatch(checkoutPermissionDenied.message, /rk_live_/);
  }
  if (previousSecret === undefined) delete process.env.STRIPE_SECRET_KEY;
  else process.env.STRIPE_SECRET_KEY = previousSecret;

  const testRetrieveRejected = await retrieveStripePriceProof({
    priceId: SALES_PARTNER_STARTER_LIVE_BINDING.stripePriceId,
    secret: "rk_live_x",
    mode: "test",
  });
  assert.equal(testRetrieveRejected.ok, false);
  if (!testRetrieveRejected.ok) assert.equal(testRetrieveRejected.reason, "secret_not_test_mode");

  const liveRetrieveRejected = await retrieveStripePriceProof({
    priceId: SALES_PARTNER_STARTER_LIVE_BINDING.stripePriceId,
    secret: "sk_test_x",
    mode: "live",
  });
  assert.equal(liveRetrieveRejected.ok, false);
  if (!liveRetrieveRejected.ok) assert.equal(liveRetrieveRejected.reason, "secret_not_live_mode");

  globalThis.fetch = originalFetch;

  const liveProof = evaluateProductionStarterLiveBindingProof({
    price: {
      id: SALES_PARTNER_STARTER_LIVE_BINDING.stripePriceId,
      livemode: true,
      active: true,
      currency: "NOK",
      unitAmount: 49900,
      type: "recurring",
      recurringInterval: "month",
      recurringIntervalCount: 1,
      taxBehavior: "exclusive",
      productId: SALES_PARTNER_STARTER_LIVE_BINDING.stripeProductId,
    },
    product: {
      id: SALES_PARTNER_STARTER_LIVE_BINDING.stripeProductId,
      livemode: true,
      active: true,
      name: "Sales Partner Starter",
    },
    livePriceId: SALES_PARTNER_STARTER_LIVE_BINDING.stripePriceId,
    liveProductId: SALES_PARTNER_STARTER_LIVE_BINDING.stripeProductId,
  });
  assert.equal(liveProof.ok, true);

  const liveKeyRequired = await createAppCommerceCheckout({
    catalog: openCatalog,
    offerId: "offer_wk_month_nok",
    customerId: "00000000-0000-4000-8000-000000000001",
    organizationId: "00000000-0000-4000-8000-000000000099",
    successUrl: "https://example.com/ok",
    cancelUrl: "https://example.com/cancel",
    env: {
      VERCEL_ENV: "production",
      AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED: "1",
      STRIPE_SECRET_KEY: "sk_test_x",
      AIPIFY_COMMERCE_PURCHASE_ALLOWED_ORGANIZATION_ID: "00000000-0000-4000-8000-000000000099",
    },
  });
  assert.equal(liveKeyRequired.ok, false);
  if (!liveKeyRequired.ok) assert.equal(liveKeyRequired.error, "offer_not_purchasable");

  assert.equal(
    resolveAipifyCustomerIdFromStripeObject({
      customer: "cus_123",
      metadata: { customer_id: "00000000-0000-4000-8000-000000000001" },
    }),
    "00000000-0000-4000-8000-000000000001"
  );
  assert.equal(
    resolveAipifyCustomerIdFromStripeObject({
      customer: "cus_123",
      metadata: { customer_id: "cus_123" },
    }),
    null
  );

  const payload = buildPaymentWebhookPayload({
    id: "sub_1",
    metadata: { plan_key: "website_kompis" },
  });
  assert.equal(payload.plan_key, "website_kompis");

  assert.equal(getCommerceSubscriptionChangePolicy().allowed, false);

  const invoices = buildCommerceInvoiceReadModel({});
  assert.equal(invoices.available, false);
  assert.equal(invoices.blocker, "no_authoritative_invoice_source");

  const sqlPath = join(process.cwd(), "docs/platform/sql-candidates/app_commerce_published_catalog_v1.sql");
  const sql = readFileSync(sqlPath, "utf8");
  const sha = createHash("sha256").update(sql).digest("hex");
  assert.match(sql, /get_app_commerce_published_catalog/);
  assert.match(sql, /PREPARED_ONLY/);
  assert.match(sql, /revoke all on function public.get_app_commerce_published_catalog/);
  assert.equal(sha.length, 64);

  const checkoutRoute = readFileSync(join(process.cwd(), "app/api/app-commerce/checkout/route.ts"), "utf8");
  assert.match(checkoutRoute, /offerId/);
  assert.doesNotMatch(checkoutRoute, /STRIPE_PRICE_ID_/);
  assert.doesNotMatch(checkoutRoute, /priceId/);

  const stripeRoute = readFileSync(join(process.cwd(), "app/api/webhooks/stripe/route.ts"), "utf8");
  assert.match(stripeRoute, /resolveAipifyCustomerIdFromStripeObject/);
  assert.match(stripeRoute, /createServiceRoleClient/);
  assert.match(stripeRoute, /upsertStripePaymentProfileForCustomer/);
  assert.match(stripeRoute, /prepareCommercialEmailEvent/);
  assert.match(stripeRoute, /Lifetime Unonight subscription rows are never rewritten here/);

  const invoicesRoute = readFileSync(
    join(process.cwd(), "app/api/app-commerce/invoices/route.ts"),
    "utf8"
  );
  assert.match(invoicesRoute, /listStripeHostedInvoicesForCustomer/);
  assert.match(invoicesRoute, /readStripeCustomerIdForAipifyCustomer/);

  const hosted = buildCommerceInvoiceReadModel({
    stripeHostedInvoices: [
      {
        id: "in_1UhA4YJYPkrdM68V13P7M7DG",
        number: "SKOURGLZ-0001",
        status: "paid",
        currency: "nok",
        amount_paid: 49900,
        created: 1732890000,
        invoice_pdf: "https://files.stripe.com/invoice_pdf/secret",
        hosted_invoice_url: "https://invoice.stripe.com/i/secret",
        receipt_url: "https://pay.stripe.com/receipts/payment/secret",
      },
    ],
  });
  assert.equal(hosted.available, true);
  assert.equal(hosted.invoices[0]?.documentKind, "receipt");
  assert.match(
    hosted.invoices[0]?.pdfUrl ?? "",
    /\/api\/app-commerce\/invoices\/in_1UhA4YJYPkrdM68V13P7M7DG\/document\?kind=receipt/
  );
  assert.match(
    hosted.invoices[0]?.invoiceDocumentUrl ?? "",
    /\/api\/app-commerce\/invoices\/in_1UhA4YJYPkrdM68V13P7M7DG\/document\?kind=invoice/
  );
  assert.doesNotMatch(hosted.invoices[0]?.pdfUrl ?? "", /files\.stripe\.com/);
  assert.doesNotMatch(hosted.invoices[0]?.pdfUrl ?? "", /pay\.stripe\.com/);

  const documentRoute = readFileSync(
    join(process.cwd(), "app/api/app-commerce/invoices/[invoiceId]/document/route.ts"),
    "utf8"
  );
  assert.match(documentRoute, /resolveCommerceTenantContext/);
  assert.match(documentRoute, /listStripeHostedInvoicesForCustomer/);
  assert.match(documentRoute, /NextResponse\.redirect/);

  const loadBundle = readFileSync(
    join(process.cwd(), "lib/core/app-menu-capability/load-bundle.ts"),
    "utf8"
  );
  assert.match(loadBundle, /resolveSalesPartnerNavAccess/);
  const navAccess = readFileSync(
    join(process.cwd(), "lib/sales-partner-commercial-product/license-nav-access.ts"),
    "utf8"
  );
  assert.match(navAccess, /tenant_commercial/);
  assert.match(navAccess, /readTenantCommercialLicenseForOwner/);
  assert.match(navAccess, /resolveSalesPartnerCommercialProductAccess/);

  const yesPack = readFileSync(
    join(
      process.cwd(),
      "docs/platform/AIPIFY_P0_FIRST_PAYMENT_FULFILLMENT_WEBHOOK_REPLAY_YES_PACKAGE.md"
    ),
    "utf8"
  );
  assert.match(yesPack, /YES_STRIPE_LIVE_WEBHOOK_DESTINATION/);
  assert.match(yesPack, /YES_STRIPE_LIVE_EVENT_RESEND_EXISTING_PAYMENT/);
  assert.match(yesPack, /YES_PROD_SQL_ACTIVATE_REPLAY\nNOT_REQUIRED/);

  const destinationLib = readFileSync(
    join(process.cwd(), "lib/app-commerce/stripe-live-webhook-destination.ts"),
    "utf8"
  );
  assert.match(destinationLib, /https:\/\/app\.aipify\.ai\/api\/webhooks\/stripe/);
  assert.match(destinationLib, /checkout\.session\.completed/);
  assert.match(destinationLib, /invoice\.payment_succeeded/);

  const destinationRoute = readFileSync(
    join(process.cwd(), "app/api/commerce-ops/stripe-live-webhook-destination/route.ts"),
    "utf8"
  );
  assert.match(destinationRoute, /YES_STRIPE_LIVE_WEBHOOK_DESTINATION/);
  assert.match(destinationRoute, /ensureAipifyStripeLiveWebhookDestination/);

  const resendLib = readFileSync(
    join(process.cwd(), "lib/app-commerce/stripe-live-event-resend.ts"),
    "utf8"
  );
  assert.match(resendLib, /checkout\.session\.completed/);
  assert.match(resendLib, /signStripeWebhookPayload|stripe-signature/);
  assert.match(resendLib, /32d748eb-9a66-4174-a416-18a813610d3e|aipify_org_id/);

  const resendRoute = readFileSync(
    join(process.cwd(), "app/api/commerce-ops/stripe-live-event-resend/route.ts"),
    "utf8"
  );
  assert.match(resendRoute, /YES_STRIPE_LIVE_EVENT_RESEND_EXISTING_PAYMENT/);
  assert.match(resendRoute, /resendExistingLivePaymentEvents/);
  assert.match(resendRoute, /price_1Uh7ejJYPkrdM68VJQBydK4H/);

  console.log("app-commerce-v1.test.ts: ok", { sqlSha256: sha });
}

void main();
