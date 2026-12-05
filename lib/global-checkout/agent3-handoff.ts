/**
 * Exact contract for Agent 3 (public sales pages / Ribbon / CTA).
 * Agent 3 must not implement a parallel Stripe motor.
 * Agent 1 owns checkout session prepare, gates, entitlements, invoices.
 */

import {
  PUBLIC_CHECKOUT_ERROR_CODES,
  PUBLIC_CHECKOUT_STATUS_CODES,
  publicCheckoutErrorI18nKey,
  publicCheckoutStatusI18nKey,
} from "./error-codes";
import { GLOBAL_CHECKOUT_PACKAGE_MATRIX } from "./package-matrix";
import { ACCOUNT_ACTIVATION_POLICY } from "./account-activation";

export const AGENT3_PUBLIC_CHECKOUT_HANDOFF = {
  owner: "agent1",
  consumer: "agent3",
  endpoint: {
    method: "POST",
    path: "/api/public-checkout/session",
    auth: "none_required_for_new_buyer",
    contentType: "application/json",
  },
  activationStatusEndpoint: {
    method: "GET",
    path: "/api/public-checkout/activation/status",
    auth: "activation_token_or_authenticated",
  },
  activationRedeemEndpoint: {
    method: "POST",
    path: "/api/public-checkout/activation/redeem",
    auth: "single_use_activation_token",
    body: { token: "act_…" },
    note: "Consumes token after verified payment; does not invent organizations.",
  },
  existingAppCheckoutEndpoint: {
    method: "POST",
    path: "/api/app-commerce/checkout",
    auth: "authenticated_tenant_required",
    note: "Reuse for logged-in APP upgrades — same Core catalog.",
  },
  requestBody: {
    productFamily: '"kompis_web" | "sales_partner_commercial"',
    planKey: "string — free|standard|pro OR starter|business|professional|enterprise",
    interval: '"month" | "year"',
    locale: "optional registered locale code",
    idempotencyKey: "string min 16 chars",
    emailHint: "optional — Stripe contact only",
    cancelPath: "optional path starting with /",
    forbiddenClientFields: [
      "amount",
      "stripePriceId",
      "price_id",
      "tenantId",
      "organizationId",
      "offerId",
      "discount",
    ],
  },
  successShapes: [
    "redirect_free_registration — href to /start with product+plan preserved",
    "session_prepared — intent + cancelHref; checkoutUrl set when gate open + Core offer purchasable + Stripe credentials match mode",
  ],
  sessionFactory: {
    module: "lib/global-checkout/guest-stripe-session.ts",
    orchestrator: "lib/global-checkout/create-public-checkout-session.ts",
    requiresGate: "AIPIFY_PUBLIC_CHECKOUT_ENABLED=1 and APP commerce gate open",
    metadataChannel: "public_guest",
    preserves: [
      "productFamily",
      "planKey",
      "interval",
      "currency",
      "locale",
      "salesLinkCode",
      "purchaseRef",
    ],
  },
  errorCodes: PUBLIC_CHECKOUT_ERROR_CODES,
  statusCodes: PUBLIC_CHECKOUT_STATUS_CODES,
  i18n: {
    errorKey: publicCheckoutErrorI18nKey,
    statusKey: publicCheckoutStatusI18nKey,
    namespace: "marketing.publicCheckout",
    locales: ["en", "no", "sv", "da", "pl", "uk", "es"] as const,
  },
  cancelFlow: {
    preserveProductPlanInterval: true,
    queryFlags: ["product", "plan", "interval", "checkout=cancelled"],
    noLicenseOnCancel: true,
  },
  returnFlow: {
    successUrlIsNotPaymentProof: true,
    activationPolicy: ACCOUNT_ACTIVATION_POLICY,
  },
  packageMatrixPath: "lib/global-checkout/package-matrix.ts",
  recommendedVisualDefaults: {
    kompisWeb: "standard_2500_answers",
    salesPartner: "business_50_sellers",
    note: "Visual recommendation only — not a different license policy.",
  },
  gates: {
    purchaseCtaAllowed: false,
    publicCheckoutEnv: "AIPIFY_PUBLIC_CHECKOUT_ENABLED",
    appCommerceEnv: "AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED",
    mustRemainClosedWithoutOwnerYes: true,
  },
  designOwnership: {
    publicSalesPages: "agent3",
    agent1MayChangePublicDesign: false,
  },
  packagesForCta: GLOBAL_CHECKOUT_PACKAGE_MATRIX.map((row) => ({
    productFamily: row.productFamily,
    planKey: row.planKey,
    requiresCard: row.requiresCard,
    checkoutChannel: row.checkoutChannel,
  })),
} as const;

export type Agent3PublicCheckoutHandoff = typeof AGENT3_PUBLIC_CHECKOUT_HANDOFF;
