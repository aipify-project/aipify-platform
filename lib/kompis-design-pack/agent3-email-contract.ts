/**
 * Agent 3 handoff — Design Pack purchase / activation email drafts.
 * Agent 3 owns outbox transport. Stripe owns payment receipts.
 * Agent 2 does not send email.
 */

import {
  COMMERCIAL_EMAIL_EVENTS,
  prepareCommercialEmailEvent,
  type CommercialEmailEvent,
} from "@/lib/app-commerce/commercial-email-events";
import { DESIGN_PACK_PRODUCT_KEY } from "./product";

export const DESIGN_PACK_AGENT3_EMAIL_CONTRACT = {
  productKey: DESIGN_PACK_PRODUCT_KEY,
  transportOwnedByAgent3: true,
  agent2MaySend: false,
  stripeOwnsPaymentReceipts: true,
  deliveryAllowed: false,
  events: [
    {
      event: "commerce_purchase_confirmed" as const satisfies CommercialEmailEvent,
      purpose: "Confirm Design Pack one-time purchase for a named website",
      requires: ["installation_id", "correlation_id", "locale"],
    },
    {
      event: "commerce_invoice_available" as const satisfies CommercialEmailEvent,
      purpose: "Invoice/receipt available in APP billing history",
      requires: ["payment_id", "correlation_id", "locale"],
    },
    {
      event: "commerce_payment_failed" as const satisfies CommercialEmailEvent,
      purpose: "Payment failed — no entitlement grant",
      requires: ["correlation_id", "locale"],
    },
  ],
  copyRequirements: {
    locales: ["en", "no", "sv", "da", "pl", "uk", "es"] as const,
    productDisplayName: "Aipify Design Pack",
    mustState: [
      "one_time_payment",
      "per_website_license",
      "premium_themes_included",
      "requires_active_kompis_web",
    ],
    mustNotState: ["subscription_renewal", "org_wide_all_sites", "price_invented_by_agent2"],
  },
  allowedCommercialEvents: COMMERCIAL_EMAIL_EVENTS,
} as const;

export function previewDesignPackAgent3Draft(input: {
  event: (typeof DESIGN_PACK_AGENT3_EMAIL_CONTRACT.events)[number]["event"];
  locale: "en" | "no" | "sv" | "da" | "pl" | "uk" | "es";
  tenantRef: string;
  recipientRef: string;
  correlationId: string;
  installationId: string;
}) {
  const draft = prepareCommercialEmailEvent({
    event: input.event,
    locale: input.locale,
    tenantRef: input.tenantRef,
    recipientRef: input.recipientRef,
    correlationId: input.correlationId,
  });
  return {
    ...draft,
    productKey: DESIGN_PACK_PRODUCT_KEY,
    installationId: input.installationId.trim(),
    deliveryAllowed: false as const,
  };
}
