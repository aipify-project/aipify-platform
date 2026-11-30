/**
 * V24 cross-agent activation contracts (types/paths only).
 * Agent 1 does not send email or overwrite Agent 2 Product Center files.
 */

import { COMMERCIAL_EMAIL_EVENTS, prepareCommercialEmailEvent } from "./commercial-email-events";
import { EXTRA_SITE_PURCHASE_STATUS } from "@/lib/kompis-multi-website/extra-site-quote-contract";

/** Agent 2 — domain capacity + extra-site UI binding. */
export const AGENT2_DOMAIN_CAPACITY_CONTRACT = {
  capacitySnapshotModule: "lib/domain-license/capacity-snapshot.ts",
  poolInvestigationModule: "lib/domain-license/pool-investigation.ts",
  extraSiteQuoteModule: "lib/kompis-multi-website/extra-site-quote-contract.ts",
  purchaseCtaAllowed: EXTRA_SITE_PURCHASE_STATUS.purchaseEnabled,
  surfaces: [
    "/app/account/subscription?tab=capacity",
    "/app/website-kompis",
    "/platform/sellers/products",
  ],
  rules: {
    oneSnapshotEverywhere: true,
    unknownIsNotZeroOrUnlimited: true,
    doNotInferCapacityFromHostnameCount: true,
    doNotHardcodeTotalOrUsed: true,
  },
} as const;

/** Agent 3 — purchase/activation notifications (transport owned by Agent 3). */
export const AGENT3_COMMERCIAL_NOTIFICATION_CONTRACT = {
  draftModule: "lib/app-commerce/commercial-email-events.ts",
  transportOwnedByAgent3: true,
  agent1MaySend: false,
  stripeOwnsPaymentReceipts: true,
  eventsForActivation: [
    "commerce_purchase_confirmed",
    "commerce_invoice_available",
    "commerce_payment_failed",
    "commerce_payment_recovered",
    "commerce_capacity_limit_reached",
  ] as const satisfies ReadonlyArray<(typeof COMMERCIAL_EMAIL_EVENTS)[number]>,
  correlation: {
    requireCorrelationId: true,
    idempotencyKeyPattern: "commerce-email:{event}:{correlationId}:{recipientRef}",
  },
} as const;

export function previewAgent3ActivationDraft(input: {
  event: (typeof AGENT3_COMMERCIAL_NOTIFICATION_CONTRACT.eventsForActivation)[number];
  locale: "en" | "no" | "sv" | "da" | "pl" | "uk" | "es";
  tenantRef: string;
  recipientRef: string;
  correlationId: string;
}) {
  return prepareCommercialEmailEvent(input);
}
