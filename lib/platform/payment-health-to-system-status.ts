/**
 * Maps Agent 1 Payment Provider Health center → System Status Stripe signals.
 * Read-only adapter — never mutates providers or credentials.
 */

import type { PaymentProviderHealthCenter, ProviderHealthCard } from "@/lib/payment-provider-health";
import {
  CANONICAL_STRIPE_WEBHOOK_URL,
  LEGACY_STRIPE_WEBHOOK_URL,
  type StripeFulfillmentHealthSignal,
} from "./stripe-webhook-health";

export function resolveStripeWebhookUrlFromHealth(card: ProviderHealthCard | null): string {
  const webhook = (card?.webhook_status ?? "").toLowerCase();
  if (webhook.includes("legacy") || webhook.includes("api.aipify.ai")) {
    return LEGACY_STRIPE_WEBHOOK_URL;
  }
  // Default to canonical verified destination; Agent 1 Payment Providers is authority.
  return CANONICAL_STRIPE_WEBHOOK_URL;
}

export function mapStripeCardToFulfillmentSignal(
  card: ProviderHealthCard | null,
): StripeFulfillmentHealthSignal | null {
  if (!card) return null;

  const apiConnected =
    card.api_connection_status === "connected" ||
    card.api_connection_status === "operational" ||
    card.api_connection_status === "ok";

  const webhookOk =
    card.webhook_status === "operational" ||
    card.webhook_status === "healthy" ||
    card.webhook_status === "verified";

  return {
    apiConnected,
    webhookReceivedAt: card.last_synchronization_at,
    verifiedProcessingAt: webhookOk ? card.last_health_check_at : null,
    fulfillmentOkAt:
      webhookOk && card.last_successful_transaction_at
        ? card.last_successful_transaction_at
        : null,
    emailTransportEnabled: false,
  };
}

export function extractStripeHealthCard(
  center: PaymentProviderHealthCenter | null,
): ProviderHealthCard | null {
  if (!center) return null;
  return center.providers.find((p) => p.provider_key === "stripe") ?? null;
}
