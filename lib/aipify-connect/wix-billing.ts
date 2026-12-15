/**
 * Wix Connect billing integration (case 3000519850 — Erel clarification).
 * Reuses Connect + CIC + existing entitlement mapping — no parallel billing/entitlement engines.
 * Live charges / marketplace publication remain YES-gated.
 *
 * Official refs (verified):
 * - Paid Plan Purchased / Changed / Auto Renewal Cancelled webhooks
 * - JWT webhook verification (app public key)
 * - Wix Checkout for Wix Billing plans; own pricing UI allowed
 * - Revenue share: 100%/0% first 12 months, then 80%/20%
 */

import type { CicConnectionRecord } from "@/lib/commerce-integration-center/connection-model";
import { assertConnectionTenantBound } from "@/lib/commerce-integration-center/connection-model";
import {
  admitConnectProviderEvent,
  type AdmitConnectEventResult,
} from "./event-envelope";
import { CONNECT_ROBOTS_ACTIVATED, type ConnectTenantBinding } from "./types";

export const WIX_CONNECT_BILLING_CONTRACT_ID =
  "agent5.connect.wix_billing.enterprise.v1" as const;
export const WIX_CONNECT_BILLING_CONTRACT_VERSION = "1.0.0" as const;
export const WIX_DEVELOPER_CASE_ID = "3000519850" as const;

/** Clarified rules — not live activation. */
export const WIX_BILLING_APPROVAL = {
  caseId: WIX_DEVELOPER_CASE_ID,
  clarificationReceived: true,
  clarifier: "Erel",
  liveActivationAuthorized: false as const,
  liveWebhooksAuthorized: false as const,
  marketplacePublicationAuthorized: false as const,
  credentialsProvisionAuthorized: false as const,
  status: "rules_clarified_activation_gated" as const,
} as const;

export type AcquisitionSource = "direct_aipify" | "wix_app_market" | "unknown";
export type BillingProviderId = "stripe" | "wix_billing" | "manual" | "none";

export type WixPaymentCycle = "MONTHLY" | "YEARLY" | "ONE_TIME" | "NO_CYCLE" | "OTHER";

export type WixBillingLifecycleEventType =
  | "app_installed"
  | "app_authorized"
  | "paid_plan_purchased"
  | "paid_plan_changed"
  | "paid_plan_auto_renewal_cancelled"
  | "app_uninstalled"
  | "connection_revoked";

export type TenantBillingBinding = {
  tenantId: string;
  acquisitionSource: AcquisitionSource;
  billingProvider: BillingProviderId;
  wixInstanceId: string | null;
  connectionId: string | null;
  /** Existing valid Aipify Stripe subscription — no duplicate Wix charge. */
  existingStripeSubscriptionActive: boolean;
  /** Product keys billed outside the Wix app surface may remain on Stripe. */
  unrelatedProductsUseStripe: true;
};

export const WIX_APPROVED_RULES = {
  unrelatedProductsDoNotRequireWixBilling: true,
  existingCustomersNoDuplicateWixCharges: true,
  ownPricingInterfaceAllowed: true,
  wixAcquiredPaidAppFeaturesRequireWixCheckout: true,
  supportsMonthly: true,
  supportsAnnual: true,
  supportsUpgrades: true,
  supportsAdditionalCapacity: true,
  supportsDowngrades: false,
  cancellationMustUseWix: true,
  revenueShareFirst12MonthsDeveloperPct: 100,
  revenueShareFirst12MonthsWixPct: 0,
  revenueShareAfter12MonthsDeveloperPct: 80,
  revenueShareAfter12MonthsWixPct: 20,
  stripeCommissionRulesDoNotAutoApply: true,
} as const;

export function resolveCheckoutRoute(input: {
  acquisitionSource: AcquisitionSource;
  featureKind: "wix_app_paid_feature" | "unrelated_aipify_product" | "existing_stripe_renewal";
  existingStripeSubscriptionActive: boolean;
}):
  | { ok: true; route: "wix_checkout" | "stripe_checkout" | "preserve_existing_stripe"; reason: string }
  | { ok: false; code: string } {
  if (input.featureKind === "existing_stripe_renewal" || input.existingStripeSubscriptionActive) {
    if (input.featureKind === "wix_app_paid_feature" && input.acquisitionSource === "wix_app_market") {
      // Wix-acquired paid app features still go to Wix Checkout even if unrelated Stripe exists.
      return {
        ok: true,
        route: "wix_checkout",
        reason: "wix_acquired_paid_app_feature",
      };
    }
    return {
      ok: true,
      route: "preserve_existing_stripe",
      reason: "existing_valid_aipify_subscription_no_duplicate_wix_charge",
    };
  }
  if (input.featureKind === "unrelated_aipify_product") {
    return {
      ok: true,
      route: "stripe_checkout",
      reason: "unrelated_product_stripe_eligible",
    };
  }
  if (input.acquisitionSource === "wix_app_market") {
    return {
      ok: true,
      route: "wix_checkout",
      reason: "wix_acquired_requires_wix_checkout",
    };
  }
  return {
    ok: true,
    route: "stripe_checkout",
    reason: "direct_aipify_acquisition",
  };
}

export function assertWixDowngradeAllowed(input: {
  previousVendorProductId: string;
  nextVendorProductId: string;
  previousCapacityMax: number | null;
  nextCapacityMax: number | null;
  previousTierRank: number;
  nextTierRank: number;
}): { ok: true } | { ok: false; code: "wix_downgrade_unsupported" } {
  const capacityDrop =
    input.previousCapacityMax != null &&
    input.nextCapacityMax != null &&
    input.nextCapacityMax < input.previousCapacityMax;
  const tierDrop = input.nextTierRank < input.previousTierRank;
  if (capacityDrop || tierDrop) {
    return { ok: false, code: "wix_downgrade_unsupported" };
  }
  return { ok: true };
}

export function computeWixRevenueShare(input: {
  firstBillingAtIso: string;
  eventAtIso: string;
  grossMinor: number;
}): {
  developerPct: 100 | 80;
  wixPct: 0 | 20;
  developerShareMinor: number;
  wixShareMinor: number;
  withinFirst12Months: boolean;
  stripeCommissionRulesApplied: false;
} {
  const first = Date.parse(input.firstBillingAtIso);
  const at = Date.parse(input.eventAtIso);
  const yearMs = 365.25 * 24 * 60 * 60 * 1000;
  const withinFirst12Months = Number.isFinite(first) && Number.isFinite(at) && at - first < yearMs;
  const developerPct = withinFirst12Months ? 100 : 80;
  const wixPct = withinFirst12Months ? 0 : 20;
  const developerShareMinor = Math.floor((input.grossMinor * developerPct) / 100);
  const wixShareMinor = input.grossMinor - developerShareMinor;
  return {
    developerPct,
    wixPct,
    developerShareMinor,
    wixShareMinor,
    withinFirst12Months,
    stripeCommissionRulesApplied: false,
  };
}

export function buildTenantBillingBinding(input: {
  tenantId: string;
  acquisitionSource: AcquisitionSource;
  wixInstanceId?: string | null;
  connectionId?: string | null;
  existingStripeSubscriptionActive: boolean;
}): TenantBillingBinding {
  const billingProvider: BillingProviderId =
    input.acquisitionSource === "wix_app_market" ? "wix_billing" : "stripe";
  return {
    tenantId: input.tenantId,
    acquisitionSource: input.acquisitionSource,
    billingProvider,
    wixInstanceId: input.wixInstanceId ?? null,
    connectionId: input.connectionId ?? null,
    existingStripeSubscriptionActive: input.existingStripeSubscriptionActive,
    unrelatedProductsUseStripe: true,
  };
}

export function preventDuplicateEntitlement(input: {
  tenantId: string;
  productKey: string;
  existingActiveEntitlement: boolean;
  incomingProvider: BillingProviderId;
}): { ok: true; action: "reuse_existing" | "create_new" } | { ok: false; code: string } {
  if (input.existingActiveEntitlement) {
    return { ok: true, action: "reuse_existing" };
  }
  if (!input.tenantId || !input.productKey) {
    return { ok: false, code: "missing_tenant_or_product" };
  }
  if (input.incomingProvider === "none") {
    return { ok: false, code: "billing_provider_required" };
  }
  return { ok: true, action: "create_new" };
}

/**
 * Verify Wix webhook JWT signature — structural gate only until credentials YES.
 * Official: JWT body signed with app public key from Wix dashboard.
 */
export function verifyWixWebhookJwt(input: {
  rawBody: string;
  publicKeyPem: string | null;
  liveCredentialsAuthorized: boolean;
}): { ok: true; verified: boolean } | { ok: false; code: string } {
  if (!input.liveCredentialsAuthorized || !WIX_BILLING_APPROVAL.liveWebhooksAuthorized) {
    return { ok: false, code: "wix_webhooks_not_authorized" };
  }
  if (!input.publicKeyPem) {
    return { ok: false, code: "wix_public_key_missing" };
  }
  if (!input.rawBody.trim()) {
    return { ok: false, code: "empty_body" };
  }
  // Credential-backed crypto verification requires vault material after YES —
  // fail closed rather than invent success.
  return { ok: false, code: "wix_jwt_verify_requires_runtime_crypto_yes" };
}

export function admitWixBillingLifecycleEvent(input: {
  connection: CicConnectionRecord;
  expectedTenantId: string;
  expectedProgramId: string;
  installationId?: string | null;
  providerEventId: string;
  eventType: WixBillingLifecycleEventType;
  occurredAt: string;
  rawBody: string;
  signatureValid: boolean;
  seenKeys: ReadonlySet<string>;
  correlationId: string;
}): AdmitConnectEventResult {
  if (input.connection.providerId !== "wix") {
    return { ok: false, reason: "connection_unbound" };
  }
  if (
    !assertConnectionTenantBound(
      input.connection,
      input.expectedTenantId,
      input.expectedProgramId,
    )
  ) {
    return { ok: false, reason: "tenant_mismatch" };
  }
  if (CONNECT_ROBOTS_ACTIVATED) {
    return { ok: false, reason: "unverified" };
  }

  const canonicalType =
    input.eventType === "paid_plan_purchased" ||
    input.eventType === "paid_plan_changed" ||
    input.eventType === "paid_plan_auto_renewal_cancelled"
      ? "subscription_renewed"
      : "connection_health";

  return admitConnectProviderEvent({
    connection: input.connection,
    expectedTenantId: input.expectedTenantId,
    expectedProgramId: input.expectedProgramId,
    installationId: input.installationId ?? null,
    providerEventId: input.providerEventId,
    canonicalType,
    occurredAt: input.occurredAt,
    rawBody: input.rawBody,
    signatureValid: input.signatureValid,
    seenKeys: input.seenKeys,
    correlationId: input.correlationId,
    source: "webhook",
  });
}

export function syncEntitlementFromWixPlan(input: {
  binding: TenantBillingBinding;
  vendorProductId: string;
  cycle: WixPaymentCycle;
  expiresOnIso: string | null;
  mappedProductKey: string | null;
  mappedTier: string | null;
  mappedMaxObjects: number | null;
  operationalAcceptance: boolean;
}):
  | {
      ok: true;
      entitlementDraft: {
        tenantId: string;
        productKey: string;
        tier: string;
        maxObjects: number | null;
        active: false;
        billingProvider: "wix_billing";
        acquisitionSource: AcquisitionSource;
        expiresAtIso: string | null;
        checkoutOpen: false;
      };
    }
  | { ok: false; code: string } {
  if (!input.mappedProductKey || !input.mappedTier) {
    return { ok: false, code: "product_mapping_required_a1" };
  }
  if (input.binding.acquisitionSource !== "wix_app_market") {
    return { ok: false, code: "acquisition_source_mismatch" };
  }
  void input.operationalAcceptance;
  void input.cycle;
  void input.vendorProductId;
  // Entitlements stay inactive until separate purchase/activation YES.
  return {
    ok: true,
    entitlementDraft: {
      tenantId: input.binding.tenantId,
      productKey: input.mappedProductKey,
      tier: input.mappedTier,
      maxObjects: input.mappedMaxObjects,
      active: false,
      billingProvider: "wix_billing",
      acquisitionSource: input.binding.acquisitionSource,
      expiresAtIso: input.expiresOnIso,
      checkoutOpen: false,
    },
  };
}

export function wixCancellationInstructionsKey(): string {
  return "customerApp.aipifyConnect.wixBilling.cancellationInstructions";
}

export function buildWixAgent1CommercialHandoff() {
  return {
    ownerAgent: 5,
    commercialAgent: 1,
    caseId: WIX_DEVELOPER_CASE_ID,
    rules: WIX_APPROVED_RULES,
    requiredMappings: [
      "vendorProductId → Aipify productKey + capacity tier",
      "MONTHLY/YEARLY cycle → billing interval",
      "additional capacity SKUs → maxObjects deltas",
    ],
    revenue: {
      reportWixShareSeparately: true,
      doNotReuseStripeCommissionEligibility: true,
      sellerAttributionNeedsExplicitWixRules: true,
    },
    checkout: {
      preserveAipifyPricingUi: true,
      wixAcquiredPaidFeatures: "wix_checkout_only",
      unrelatedProducts: "stripe_eligible",
    },
    activationGates: WIX_BILLING_APPROVAL,
  };
}

export function buildWixAgent2KompisHandoff() {
  return {
    ownerAgent: 5,
    executorAgent: 2,
    capabilities: [
      "wix.connection.health",
      "wix.billing.status_read",
      "wix.checkout.route_explain",
      "wix.cancellation.instructions",
    ] as const,
    rules: {
      noInventedEntitlements: true,
      noStripeCheckoutForWixAcquiredPaidFeatures: true,
      writesRequireAuthorization: true,
    },
  };
}

export function buildWixAgent3CommsHandoff() {
  return {
    ownerAgent: 5,
    transportAgent: 3,
    sendArmedDefault: false,
    intents: [
      "wix_connection_health",
      "wix_paid_plan_purchased",
      "wix_paid_plan_changed",
      "wix_auto_renewal_cancelled",
      "wix_uninstall",
      "wix_billing_reconciliation_failure",
    ] as const,
    rules: {
      noOutboundWithoutYes: true,
      noWebsiteKompisPublicChainEdits: true,
    },
  };
}

export function evaluateWixInstallAuthorizeRevoke(input: {
  stage: "install" | "authorize" | "revoke" | "uninstall";
  binding: ConnectTenantBinding | null;
  credentialRefPresent: boolean;
  liveCredentialsAuthorized: boolean;
}): { ok: boolean; code: string; robotsActivated: false } {
  if (CONNECT_ROBOTS_ACTIVATED) {
    return { ok: false, code: "robots_unexpectedly_active", robotsActivated: false };
  }
  if (!input.liveCredentialsAuthorized || !WIX_BILLING_APPROVAL.credentialsProvisionAuthorized) {
    return { ok: false, code: "credentials_not_authorized", robotsActivated: false };
  }
  if (input.stage === "install" || input.stage === "authorize") {
    if (!input.binding) {
      return { ok: false, code: "tenant_binding_required", robotsActivated: false };
    }
    if (!input.credentialRefPresent) {
      return { ok: false, code: "vault_credential_ref_required", robotsActivated: false };
    }
  }
  return {
    ok: true,
    code: `wix_${input.stage}_contract_ready`,
    robotsActivated: false,
  };
}

export function wixConnectBillingMeta() {
  return {
    contractId: WIX_CONNECT_BILLING_CONTRACT_ID,
    version: WIX_CONNECT_BILLING_CONTRACT_VERSION,
    approval: WIX_BILLING_APPROVAL,
    rules: WIX_APPROVED_RULES,
    docs: {
      webhooks: "https://dev.wix.com/docs/build-apps/develop-your-app/api-integrations/events-and-webhooks/about-webhooks",
      verify: "https://dev.wix.com/docs/build-apps/build-your-app/authentication/verify-wix-requests",
      paidPlanPurchased:
        "https://dev.wix.com/docs/api-reference/app-management/app-instance/paid-plan-purchased",
      paidPlanChanged:
        "https://dev.wix.com/docs/api-reference/app-management/app-instance/paid-plan-changed",
      autoRenewalCancelled:
        "https://dev.wix.com/docs/api-reference/app-management/app-instance/paid-plan-auto-renewal-cancelled",
      monetize: "https://dev.wix.com/docs/build-apps/build-your-app/pricing-plans/set-up-your-app-pricing",
    },
  };
}
