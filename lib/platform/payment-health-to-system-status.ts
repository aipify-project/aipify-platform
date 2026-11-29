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

  const webhookStatus = (card.webhook_status ?? "").toLowerCase();
  const signedVerified =
    webhookStatus === "verified" ||
    webhookStatus === "signed" ||
    webhookStatus === "signature_verified";
  // Destination/API connected alone is configuration — not signed delivery evidence.
  const destinationConfigured =
    apiConnected ||
    webhookStatus.includes("configured") ||
    webhookStatus === "operational" ||
    webhookStatus === "healthy" ||
    webhookStatus === "not_configured" ||
    Boolean(card.last_synchronization_at);

  return {
    apiConnected,
    destinationConfigured,
    webhookReceivedAt: card.last_synchronization_at,
    signedDeliveryVerifiedAt: signedVerified ? card.last_health_check_at : null,
    verifiedProcessingAt: signedVerified ? card.last_health_check_at : null,
    fulfillmentOkAt:
      signedVerified && card.last_successful_transaction_at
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
