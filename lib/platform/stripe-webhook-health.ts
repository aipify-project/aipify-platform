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

export type StripeWebhookEndpointClass = "canonical" | "legacy" | "unknown" | "missing";

export type StripeFulfillmentHealthSignal = {
  /** Agent 1 publishes this when Core has verified processing evidence. */
  apiConnected: boolean | null;
  webhookReceivedAt: string | null;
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

  if (endpointClass === "legacy") {
    return {
      endpointClass,
      configuredUrlLabel: LEGACY_STRIPE_WEBHOOK_URL,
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

  if (signal.fulfillmentOkAt) {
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

  if (signal.webhookReceivedAt || signal.verifiedProcessingAt || signal.apiConnected) {
    return {
      endpointClass: "canonical",
      configuredUrlLabel: CANONICAL_STRIPE_WEBHOOK_URL,
      phase: "configured",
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
