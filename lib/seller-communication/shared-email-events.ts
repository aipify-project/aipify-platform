/**
 * Shared Aipify Core email event prep for seller communication (Agent 3 ↔ Agent 4).
 * No send. No parallel templates. No customer-specific names. No PII in UTM.
 * Transport remains gated until verified + explicit owner YES.
 *
 * Agent 4 owns email templates/transport. Support + seller event keys are also listed in
 * `lib/communication/shared-system-email-events.ts` (keep seller keys identical).
 */

import { AIPIFY_PRODUCT_ATTRIBUTION_UTM } from "@/lib/aipify-product-attribution/constants";

export const SELLER_COMM_EMAIL_TRANSPORT_ALLOWED = false as const;

export const SELLER_COMM_EMAIL_EVENTS = [
  "seller_message_received",
  "seller_announcement_published",
] as const;

export type SellerCommEmailEvent = (typeof SELLER_COMM_EMAIL_EVENTS)[number];

export type SellerCommEmailEventDraft = {
  event: SellerCommEmailEvent;
  /** Recipient locale — never assume NO. */
  locale: "en" | "no" | "sv" | "da" | "pl" | "uk" | "es";
  /** Tenant branding token only — never a real customer display name in Core. */
  tenantBrandKey: string;
  /** Opaque recipient ref — not email/PII. */
  recipientRef: string;
  idempotencyKey: string;
  tracking: {
    /** Central Product of Aipify footer tracking path only. */
    footerPath: "/product-of-aipify";
    /** Allowed UTM keys — no email, name, or tenant slug with PII. */
    utm: {
      utm_source: typeof AIPIFY_PRODUCT_ATTRIBUTION_UTM.source;
      utm_medium: typeof AIPIFY_PRODUCT_ATTRIBUTION_UTM.medium;
      utm_campaign: typeof AIPIFY_PRODUCT_ATTRIBUTION_UTM.campaign;
      utm_content: SellerCommEmailEvent;
    };
  };
  deliveryAllowed: false;
};

export function prepareSellerCommEmailEvent(input: {
  event: SellerCommEmailEvent;
  locale: SellerCommEmailEventDraft["locale"];
  tenantBrandKey: string;
  recipientRef: string;
  correlationId: string;
}): SellerCommEmailEventDraft {
  const tenantBrandKey = input.tenantBrandKey.trim() || "tenant";
  const recipientRef = input.recipientRef.trim();
  return {
    event: input.event,
    locale: input.locale,
    tenantBrandKey,
    recipientRef,
    idempotencyKey: `seller-comm-email:${input.event}:${input.correlationId}:${recipientRef}`,
    tracking: {
      footerPath: "/product-of-aipify",
      utm: {
        utm_source: AIPIFY_PRODUCT_ATTRIBUTION_UTM.source,
        utm_medium: AIPIFY_PRODUCT_ATTRIBUTION_UTM.medium,
        utm_campaign: AIPIFY_PRODUCT_ATTRIBUTION_UTM.campaign,
        utm_content: input.event,
      },
    },
    deliveryAllowed: false,
  };
}

export function assertSellerCommEmailNotSent(): void {
  if (SELLER_COMM_EMAIL_TRANSPORT_ALLOWED) {
    throw new Error("seller_comm_email_transport_unexpectedly_open");
  }
}
