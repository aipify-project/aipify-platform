/**
 * Read-only Stripe webhook endpoint truth for Platform System Status (Agent 3).
 * Agent 1 owns Payment Providers + Stripe integration — this never mutates endpoints,
 * secrets, or replays events. Env key presence ≠ operational fulfillment.
 */

/** Canonical LIVE destination verified in Agent 1 docs / app-commerce module. */
export const CANONICAL_STRIPE_WEBHOOK_URL =
  "https://app.aipify.ai/api/webhooks/stripe" as const;

/** Legacy destination sometimes shown in older Payment Providers UI — not the verified route. */
export const LEGACY_STRIPE_WEBHOOK_URL =
  "https://api.aipify.ai/webhooks/stripe" as const;

/** Legacy LIVE destination currently failing Stripe retries (P0 incident). */
export const LEGACY_AIPIFY_TECH_STRIPE_WEBHOOK_URL =
  "https://aipify.tech/api/payments/stripe/webhook" as const;

export type StripeWebhookEndpointClass = "canonical" | "legacy" | "legacy_tech" | "unknown" | "missing";

export type StripeFulfillmentHealthSignal = {
  /** Agent 1 publishes this when Core has verified processing evidence. */
  apiConnected: boolean | null;
  /**
   * Owner/dashboard may report destination configured — NOT signed delivery proof.
   * Agent 1 must publish signedDeliveryVerifiedAt after a verified signature accept.
   */
  destinationConfigured?: boolean | null;
  webhookReceivedAt: string | null;
  /** Set only after Agent 1 confirms a signed Stripe delivery was accepted. */
  signedDeliveryVerifiedAt?: string | null;
  verifiedProcessingAt: string | null;
  fulfillmentOkAt: string | null;
  emailTransportEnabled: boolean;
  /** Stale if last success older than this many hours (default 48). */
  staleAfterHours?: number;
};

export type StripeWebhookHealthView = {
  endpointClass: StripeWebhookEndpointClass;
  configuredUrlLabel: string;
  phase:
    | "not_configured"
    | "configured"
    | "receiving"
    | "last_success"
    | "delayed"
    | "error"
    | "unknown";
  status: "operational" | "degraded" | "outage" | "pending";
  detailKey:
    | "legacyEndpoint"
    | "canonicalPendingFulfillment"
    | "configuredNoSignedEvidence"
    | "fulfillmentVerified"
    | "fulfillmentStale"
    | "fulfillmentUnknown"
    | "emailTransportSeparate";
};

export function classifyStripeWebhookUrl(url: string | null | undefined): StripeWebhookEndpointClass {
  const normalized = (url ?? "").trim().replace(/\/$/, "");
  if (!normalized) return "missing";
  if (normalized === CANONICAL_STRIPE_WEBHOOK_URL) return "canonical";
  if (normalized === LEGACY_STRIPE_WEBHOOK_URL) return "legacy";
  if (normalized === LEGACY_AIPIFY_TECH_STRIPE_WEBHOOK_URL) return "legacy_tech";
  return "unknown";
}

/**
 * Build honest Stripe webhook health from optional Agent 1 fulfillment signal.
 * Never infers operational from STRIPE_WEBHOOK_SECRET alone.
 */
export function buildStripeWebhookHealthView(input: {
  configuredUrl?: string | null;
  fulfillment?: StripeFulfillmentHealthSignal | null;
  now?: Date;
}): StripeWebhookHealthView {
  const endpointClass = classifyStripeWebhookUrl(input.configuredUrl ?? CANONICAL_STRIPE_WEBHOOK_URL);
  const signal = input.fulfillment;
  const now = input.now ?? new Date();

  if (endpointClass === "legacy" || endpointClass === "legacy_tech") {
    return {
      endpointClass,
      configuredUrlLabel:
        endpointClass === "legacy_tech"
          ? LEGACY_AIPIFY_TECH_STRIPE_WEBHOOK_URL
          : LEGACY_STRIPE_WEBHOOK_URL,
      phase: "error",
      status: "degraded",
      detailKey: "legacyEndpoint",
    };
  }

  if (!signal) {
    return {
      endpointClass: endpointClass === "missing" ? "missing" : "canonical",
      configuredUrlLabel: CANONICAL_STRIPE_WEBHOOK_URL,
      phase: "unknown",
      status: "pending",
      detailKey: "fulfillmentUnknown",
    };
  }

  const signedAt = signal.signedDeliveryVerifiedAt || signal.verifiedProcessingAt;
  const hasSignedEvidence = Boolean(signedAt);

  if (signal.fulfillmentOkAt && hasSignedEvidence) {
    const okAt = Date.parse(signal.fulfillmentOkAt);
    const staleHours = signal.staleAfterHours ?? 48;
    const ageHours = Number.isFinite(okAt) ? (now.getTime() - okAt) / 3_600_000 : Infinity;
    if (ageHours > staleHours) {
      return {
        endpointClass: "canonical",
        configuredUrlLabel: CANONICAL_STRIPE_WEBHOOK_URL,
        phase: "delayed",
        status: "degraded",
        detailKey: "fulfillmentStale",
      };
    }
    return {
      endpointClass: "canonical",
      configuredUrlLabel: CANONICAL_STRIPE_WEBHOOK_URL,
      phase: "last_success",
      status: "operational",
      detailKey: "fulfillmentVerified",
    };
  }

  // Owner-reported destination / secret / API connected ≠ signed delivery proof.
  if (
    signal.destinationConfigured ||
    signal.apiConnected ||
    (signal.webhookReceivedAt && !hasSignedEvidence)
  ) {
    return {
      endpointClass: "canonical",
      configuredUrlLabel: CANONICAL_STRIPE_WEBHOOK_URL,
      phase: "configured",
      status: "pending",
      detailKey: hasSignedEvidence
        ? "canonicalPendingFulfillment"
        : "configuredNoSignedEvidence",
    };
  }

  if (hasSignedEvidence && !signal.fulfillmentOkAt) {
    return {
      endpointClass: "canonical",
      configuredUrlLabel: CANONICAL_STRIPE_WEBHOOK_URL,
      phase: "receiving",
      status: "pending",
      detailKey: "canonicalPendingFulfillment",
    };
  }

  return {
    endpointClass: "canonical",
    configuredUrlLabel: CANONICAL_STRIPE_WEBHOOK_URL,
    phase: "unknown",
    status: "pending",
    detailKey: signal.emailTransportEnabled ? "emailTransportSeparate" : "fulfillmentUnknown",
  };
}
