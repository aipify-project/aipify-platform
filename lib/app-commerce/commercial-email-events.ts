/**
 * Agent 1 ↔ Agent 3 — commercial product lifecycle email event drafts.
 * Agent 3 owns shared Core email events/outbox transport. Stripe owns payment receipts.
 * Aipify drafts product welcome/activation/renewal-failure notifications only.
 * No send / transport activation by Agent 1.
 */

export const COMMERCIAL_EMAIL_TRANSPORT_ALLOWED = false as const;

export const COMMERCIAL_EMAIL_EVENTS = [
  "commerce_purchase_confirmed",
  "commerce_invoice_available",
  "commerce_subscription_upgraded",
  "commerce_subscription_downgraded",
  "commerce_subscription_canceled",
  "commerce_payment_failed",
  "commerce_payment_recovered",
  "commerce_capacity_limit_reached",
] as const;

export type CommercialEmailEvent = (typeof COMMERCIAL_EMAIL_EVENTS)[number];

export type CommercialEmailEventDraft = {
  event: CommercialEmailEvent;
  locale: "en" | "no" | "sv" | "da" | "pl" | "uk" | "es";
  /** Opaque tenant ref — never customer display name. */
  tenantRef: string;
  /** Opaque recipient ref — not email/PII. */
  recipientRef: string;
  idempotencyKey: string;
  tracking: {
    footerPath: "/product-of-aipify";
    utm: {
      utm_source: "aipify";
      utm_medium: "email";
      utm_campaign: CommercialEmailEvent;
    };
  };
  deliveryAllowed: false;
};

export function prepareCommercialEmailEvent(input: {
  event: CommercialEmailEvent;
  locale: CommercialEmailEventDraft["locale"];
  tenantRef: string;
  recipientRef: string;
  correlationId: string;
}): CommercialEmailEventDraft {
  const tenantRef = input.tenantRef.trim() || "tenant";
  const recipientRef = input.recipientRef.trim();
  return {
    event: input.event,
    locale: input.locale,
    tenantRef,
    recipientRef,
    idempotencyKey: `commerce-email:${input.event}:${input.correlationId}:${recipientRef}`,
    tracking: {
      footerPath: "/product-of-aipify",
      utm: {
        utm_source: "aipify",
        utm_medium: "email",
        utm_campaign: input.event,
      },
    },
    deliveryAllowed: false,
  };
}

export function assertCommercialEmailNotSent(): void {
  if (COMMERCIAL_EMAIL_TRANSPORT_ALLOWED) {
    throw new Error("commercial_email_transport_unexpectedly_open");
  }
}
