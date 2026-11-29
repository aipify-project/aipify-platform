/**
 * Shared read-only Platform System Status contract (Agent 3).
 * Agent 1 owns Stripe/payment-provider truth — this module never mutates providers
 * and never invents operational from env keys alone.
 */

import type { PaymentProviderSummary, PlatformMetrics, PlatformServiceStatus } from "./types";
import {
  buildStripeWebhookHealthView,
  type StripeFulfillmentHealthSignal,
} from "./stripe-webhook-health";

export type SystemHealthPhase =
  | "not_configured"
  | "configured"
  | "connected"
  | "receiving"
  | "last_success"
  | "delayed"
  | "error"
  | "unknown"
  | "disabled"
  | "pending_setup"
  | "operational"
  | "degraded"
  | "outage";

export type SystemHealthServiceId =
  | "supabase"
  | "resend"
  | "klarna"
  | "stripe"
  | "aipifyApi"
  | "installWebhooks"
  | "stripeWebhooks";

export type SystemHealthServiceView = {
  id: SystemHealthServiceId;
  /** Maps to existing UI status labels where possible. */
  status: PlatformServiceStatus;
  phase: SystemHealthPhase;
  checkedAt: string;
  nextActionHref: string | null;
  nextActionKey: string | null;
  /** Stripe webhook honesty key — localized in Platform Systemstatus UI. */
  detailKey?: string | null;
};

export type SystemHealthSnapshot = {
  checkedAt: string;
  services: SystemHealthServiceView[];
  summaryTone: "attention" | "unknown" | "clear";
  summaryKey: "attentionRequired" | "unknown" | "allClear";
};

function providerPhase(summary: PaymentProviderSummary | undefined): {
  status: PlatformServiceStatus;
  phase: SystemHealthPhase;
} {
  if (!summary) {
    return { status: "pending", phase: "unknown" };
  }
  if (summary.failed_count > 0) {
    return { status: "degraded", phase: "error" };
  }
  // Active payment profiles ≠ verified Core fulfillment. Stay pending until Agent 1
  // publishes an authoritative fulfillment health signal.
  if (summary.active_count > 0) {
    return { status: "pending", phase: "configured" };
  }
  if (summary.trialing_count > 0 || summary.customer_count > 0) {
    return { status: "pending", phase: "pending_setup" };
  }
  return { status: "pending", phase: "not_configured" };
}

/**
 * Build honest system health from Core metrics + payment-provider aggregates.
 * Does not probe Stripe with unsigned HTTP, does not treat env presence as operational,
 * and separates install webhooks from Stripe event delivery.
 */
export function buildSystemHealthSnapshot(input: {
  metrics: PlatformMetrics | null;
  providers: PaymentProviderSummary[];
  /** Optional Agent 1 fulfillment ledger signal — never invent from env keys. */
  stripeFulfillment?: StripeFulfillmentHealthSignal | null;
  /** Configured Stripe webhook URL from Payment Providers (read-only). */
  stripeWebhookUrl?: string | null;
  now?: Date;
}): SystemHealthSnapshot {
  const checkedAt = (input.now ?? new Date()).toISOString();
  const stripe = input.providers.find((p) => p.provider === "stripe");
  const klarna = input.providers.find((p) => p.provider === "klarna");
  const stripeView = providerPhase(stripe);
  const klarnaView = providerPhase(klarna);
  const stripeWebhook = buildStripeWebhookHealthView({
    configuredUrl: input.stripeWebhookUrl,
    fulfillment: input.stripeFulfillment,
    now: input.now,
  });

  const metricsMissing = !input.metrics;
  const installFailed = (input.metrics?.installations.failed ?? 0) > 0;

  const services: SystemHealthServiceView[] = [
    {
      id: "supabase",
      // Metrics RPC reaching this builder implies DB reachable for this admin read.
      status: metricsMissing ? "pending" : "operational",
      phase: metricsMissing ? "unknown" : "last_success",
      checkedAt,
      nextActionHref: null,
      nextActionKey: metricsMissing ? "retryHealth" : null,
    },
    {
      id: "resend",
      // API key presence is not delivery proof — transport remains OFF until Agent 4 YES.
      status: "pending",
      phase: "configured",
      checkedAt,
      nextActionHref: null,
      nextActionKey: "emailTransportOff",
    },
    {
      id: "klarna",
      status: klarnaView.status,
      phase: klarnaView.phase,
      checkedAt,
      nextActionHref: "/platform/billing/payment-providers",
      nextActionKey: "reviewPaymentProviders",
    },
    {
      id: "stripe",
      status: stripeView.status,
      phase: stripeView.phase,
      checkedAt,
      nextActionHref: "/platform/billing/payment-providers",
      nextActionKey: "confirmStripeFulfillment",
    },
    {
      id: "aipifyApi",
      status: metricsMissing ? "pending" : "operational",
      phase: metricsMissing ? "unknown" : "last_success",
      checkedAt,
      nextActionHref: null,
      nextActionKey: metricsMissing ? "retryHealth" : null,
    },
    {
      id: "installWebhooks",
      status: metricsMissing ? "pending" : installFailed ? "degraded" : "operational",
      phase: metricsMissing ? "unknown" : installFailed ? "error" : "last_success",
      checkedAt,
      nextActionHref: "/platform/installations",
      nextActionKey: installFailed ? "reviewInstallations" : null,
    },
    {
      id: "stripeWebhooks",
      // Distinct from install webhooks. Canonical URL ≠ operational without fulfillment proof.
      status: stripeWebhook.status,
      phase: stripeWebhook.phase,
      checkedAt,
      nextActionHref: "/platform/billing/payment-providers",
      nextActionKey:
        stripeWebhook.detailKey === "legacyEndpoint"
          ? "confirmStripeFulfillment"
          : stripeWebhook.status === "operational"
            ? null
            : "confirmStripeFulfillment",
      detailKey: stripeWebhook.detailKey,
    },
  ];

  const hasAttention = services.some(
    (s) =>
      s.status === "degraded" ||
      s.status === "outage" ||
      s.phase === "error" ||
      s.phase === "pending_setup" ||
      s.phase === "not_configured" ||
      s.phase === "configured",
  );
  const hasUnknown = services.some((s) => s.phase === "unknown");

  let summaryTone: SystemHealthSnapshot["summaryTone"] = "clear";
  let summaryKey: SystemHealthSnapshot["summaryKey"] = "allClear";
  if (hasAttention) {
    summaryTone = "attention";
    summaryKey = "attentionRequired";
  } else if (hasUnknown || metricsMissing) {
    summaryTone = "unknown";
    summaryKey = "unknown";
  }

  return { checkedAt, services, summaryTone, summaryKey };
}
