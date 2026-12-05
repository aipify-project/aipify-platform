/**
 * AIPIFY_GLOBAL_CHECKOUT_AND_ACCOUNT_ACTIVATION_MASTER_V1 — central contract map.
 */

import { AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_URL } from "@/lib/app-commerce/saas-stripe-webhook";
import { AGENT3_PUBLIC_CHECKOUT_HANDOFF } from "./agent3-handoff";
import { AGENT4_SHOPIFY_BILLING_CHANNEL_CONTRACT } from "./agent4-shopify-channel";
import { ACCOUNT_ACTIVATION_POLICY } from "./account-activation";
import { PACKAGE_PRICE_AUTHORITY_NOTES } from "./package-matrix";

export const GLOBAL_CHECKOUT_MASTER_CONTRACT = {
  id: "AIPIFY_GLOBAL_CHECKOUT_AND_ACCOUNT_ACTIVATION_MASTER_V1",
  reuse: {
    appCommerceCheckout: {
      path: "/api/app-commerce/checkout",
      module: "lib/app-commerce/create-commerce-checkout.ts",
      requiresAuthTenant: true,
      gate: "AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED / TEST flag",
    },
    appCommerceCatalog: {
      module: "lib/app-commerce/load-catalog.ts + published-catalog.ts",
      authority: "Core published offers only",
    },
    commerceBillingSalesIntent: {
      module: "lib/commercial-billing-sales/checkout.ts",
      note: "Tenant-bound prepareCheckoutIntent; liveSessionCreationEnabled=false",
    },
    stripeWebhook: {
      url: AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_URL,
      module: "lib/app-commerce/saas-stripe-webhook.ts",
      rule: "Signature + idempotent events; redirect never activates license",
    },
    productCenterPricing: {
      rpc: "get_csp_product_variants_bundle",
      module: "lib/product-catalog/authoritative-pricing.ts",
    },
    websiteKompisDisplayCatalog: {
      module: "lib/website-kompis-plans/catalog.ts",
      checkoutEnabled: false,
      offerStatus: "planned",
    },
    salesPartnerCapacity: {
      module: "lib/app-commerce/subscription-lifecycle.ts",
      capacities: [10, 50, 100, 250],
    },
  },
  gaps: [
    "Guest Stripe session factory is wired in code; Production remains closed until AIPIFY_PUBLIC_CHECKOUT_ENABLED + APP commerce YES.",
    "Kompis Web Standard/Pro lack published purchasable Stripe price bindings for public buy (expected offerIds documented; no live price creation in this job).",
    "Sales Partner Business/Professional/Enterprise lack LIVE public offer bindings (Starter LIVE exists for APP commerce only).",
    "Durable public purchaseRef / activation token Core store SQL prepared — apply requires separate YES (not applied).",
    "Org/customer binder after token consume still requires activation-store + identity YES (no duplicate customer invent).",
    "Native Stripe→destination delivery still pending per saas-stripe-webhook alignment.",
  ],
  closedGates: [
    "AIPIFY_PUBLIC_CHECKOUT_ENABLED (default unset/closed)",
    "AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED (production closed unless owner YES)",
    "AIPIFY_APP_COMMERCE_EMBEDDED_CHECKOUT_ENABLED",
    "purchaseCtaAllowed on public marketing journeys",
  ],
  priceAuthorityNotes: PACKAGE_PRICE_AUTHORITY_NOTES,
  activation: ACCOUNT_ACTIVATION_POLICY,
  agent3: AGENT3_PUBLIC_CHECKOUT_HANDOFF,
  agent4: AGENT4_SHOPIFY_BILLING_CHANNEL_CONTRACT,
  statuses: {
    CODE_LIVE: "pending_pr",
    CHECKOUT_OPERATIONAL: false,
    OWNER_E2E: "NOT_RUN",
    ECONOMIC_ACTIVATION: false,
    OVERALL_COMPLETE: false,
  },
} as const;
