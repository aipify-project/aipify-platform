/**
 * Shared system email event keys (Support + Seller communication).
 *
 * Ownership: Agent 4 owns email templates, transport, and send. This module is
 * PREP ONLY — stable event keys and a draft envelope so Support (Agent 3) and Seller
 * communication can reference the same keys. It never sends, never registers a
 * template, and never opens transport.
 *
 * Rules:
 * - Transport is OFF (`SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED = false`).
 * - Footer tracking goes through the central Product of Aipify path only.
 * - UTM: utm_source=aipify_product, utm_medium=email, utm_campaign=product_of_aipify,
 *   utm_content=<event key>. No email, name, ticket id, tenant slug, or any PII.
 * - Recipient is an opaque reference, not an address.
 * - No customer names in Core.
 *
 * Seller-only events remain in `lib/seller-communication/shared-email-events.ts`; the keys
 * here for seller events are identical so both modules agree.
 */

import { AIPIFY_PRODUCT_ATTRIBUTION_UTM } from "@/lib/aipify-product-attribution/constants";
import {
  marketingEmailFooterEligibility,
  transactionalEmailFooterEligibility,
  type EmailFooterEligibility,
} from "@/lib/aipify-product-attribution/email-system-footer";

export const SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED = false as const;

export const SHARED_SYSTEM_EMAIL_EVENTS = [
  "support_public_reply",
  "support_customer_reply",
  "support_new_request",
  "seller_message_received",
  "seller_announcement_published",
  /** VoC admin reply — separate from support tickets; transport still OFF. */
  "feedback_admin_reply",
] as const;

export type SharedSystemEmailEvent = (typeof SHARED_SYSTEM_EMAIL_EVENTS)[number];

export const SHARED_SYSTEM_EMAIL_LOCALES = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;
export type SharedSystemEmailLocale = (typeof SHARED_SYSTEM_EMAIL_LOCALES)[number];

export type SharedSystemEmailEventDraft = {
  event: SharedSystemEmailEvent;
  /** Recipient locale — never assume NO. */
  locale: SharedSystemEmailLocale;
  /** Tenant branding token only — never a real customer display name in Core. */
  tenantBrandKey: string;
  /** Opaque recipient reference — not an email address or other PII. */
  recipientRef: string;
  idempotencyKey: string;
  tracking: {
    footerPath: "/product-of-aipify";
    /** Canonical recruitment track when marketing CTA is eligible. */
    recruitTrackPath: "/r/email-salepartner";
    utm: {
      utm_source: typeof AIPIFY_PRODUCT_ATTRIBUTION_UTM.source;
      utm_medium: typeof AIPIFY_PRODUCT_ATTRIBUTION_UTM.medium;
      utm_campaign: typeof AIPIFY_PRODUCT_ATTRIBUTION_UTM.campaign;
      /** Event / template key only — never a personal identifier. */
      utm_content: SharedSystemEmailEvent;
    };
  };
  /** Promotional CTA gate — support/VoC default neutral. */
  footerEligibility: EmailFooterEligibility;
  deliveryAllowed: false;
};

/** Support + VoC replies are mandatory correspondence — neutral attribution only. */
const NEUTRAL_FOOTER_EVENTS: ReadonlySet<SharedSystemEmailEvent> = new Set([
  "support_public_reply",
  "support_customer_reply",
  "support_new_request",
  "feedback_admin_reply",
]);

export function footerEligibilityForSharedEvent(
  event: SharedSystemEmailEvent,
  marketingPermission = false,
): EmailFooterEligibility {
  if (NEUTRAL_FOOTER_EVENTS.has(event)) {
    return transactionalEmailFooterEligibility();
  }
  return marketingEmailFooterEligibility(marketingPermission);
}

export function isSharedSystemEmailEvent(value: unknown): value is SharedSystemEmailEvent {
  return (
    typeof value === "string" &&
    (SHARED_SYSTEM_EMAIL_EVENTS as readonly string[]).includes(value)
  );
}

export function prepareSharedSystemEmailEvent(input: {
  event: SharedSystemEmailEvent;
  locale: SharedSystemEmailLocale;
  tenantBrandKey: string;
  recipientRef: string;
  /** Opaque correlation id (e.g. message/announcement id). Never an email or name. */
  correlationId: string;
  /** Lawful marketing permission for promotional footer CTA — never invent consent. */
  marketingPermission?: boolean;
}): SharedSystemEmailEventDraft {
  const tenantBrandKey = input.tenantBrandKey.trim() || "tenant";
  const recipientRef = input.recipientRef.trim();
  return {
    event: input.event,
    locale: input.locale,
    tenantBrandKey,
    recipientRef,
    idempotencyKey: `shared-system-email:${input.event}:${input.correlationId}:${recipientRef}`,
    tracking: {
      footerPath: "/product-of-aipify",
      recruitTrackPath: "/r/email-salepartner",
      utm: {
        utm_source: AIPIFY_PRODUCT_ATTRIBUTION_UTM.source,
        utm_medium: AIPIFY_PRODUCT_ATTRIBUTION_UTM.medium,
        utm_campaign: AIPIFY_PRODUCT_ATTRIBUTION_UTM.campaign,
        utm_content: input.event,
      },
    },
    footerEligibility: footerEligibilityForSharedEvent(
      input.event,
      input.marketingPermission === true,
    ),
    deliveryAllowed: false,
  };
}

export function assertSharedSystemEmailNotSent(): void {
  if (SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED) {
    throw new Error("shared_system_email_transport_unexpectedly_open");
  }
}
