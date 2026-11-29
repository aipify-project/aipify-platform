import type { WebsiteKompisCommunicationTemplate } from "./types";

/**
 * Draft communication catalog for Platform preview.
 * No send pipeline — customer transactional email catalogs are MISSING in Core.
 * Product-agnostic replacements live in lib/product-communication/agnostic-template-model.ts.
 * Agent 1 owns Product Center/billing dates; Agent 3 owns outbox; Agent 4 owns product templates.
 * Do not delete this page or lose mapped templates during consolidation.
 */
export const WEBSITE_KOMPIS_COMMUNICATION_TEMPLATES: readonly WebsiteKompisCommunicationTemplate[] =
  [
    {
      id: "welcome_free",
      deliveryStatus: "draft_preview_only",
      requiresLedgerEvent: false,
      requiresStripeEvent: false,
    },
    {
      id: "quota_remaining_30",
      deliveryStatus: "draft_preview_only",
      requiresLedgerEvent: true,
      requiresStripeEvent: false,
    },
    {
      id: "quota_remaining_10",
      deliveryStatus: "draft_preview_only",
      requiresLedgerEvent: true,
      requiresStripeEvent: false,
    },
    {
      id: "quota_remaining_0",
      deliveryStatus: "draft_preview_only",
      requiresLedgerEvent: true,
      requiresStripeEvent: false,
    },
    {
      id: "upgrade_confirmed",
      deliveryStatus: "draft_preview_only",
      requiresLedgerEvent: true,
      requiresStripeEvent: true,
    },
    {
      id: "invoice_paid",
      deliveryStatus: "draft_preview_only",
      requiresLedgerEvent: false,
      requiresStripeEvent: true,
      /** Stripe owns payment receipts — Core must not duplicate invoice_receipt. */
      legacySupersededBy: "stripe_owned_payment_notice",
    },
    {
      id: "payment_failed",
      deliveryStatus: "draft_preview_only",
      requiresLedgerEvent: false,
      requiresStripeEvent: true,
    },
    {
      id: "payment_grace_3_days",
      deliveryStatus: "draft_preview_only",
      requiresLedgerEvent: false,
      requiresStripeEvent: true,
      /** Superseded by approved billing standard — keep for map; never send as 3-day grace. */
      legacySupersededBy: "renewal_failed_extra_access",
    },
    {
      id: "reactivated",
      deliveryStatus: "draft_preview_only",
      requiresLedgerEvent: true,
      requiresStripeEvent: true,
    },
  ] as const;

export type WebsiteKompisEmailPreviewCopy = {
  subject: string;
  title: string;
  body: string;
  ctaLabel: string;
};

/** Localized preview bodies — presentation only; never marks delivery as sent. */
export function buildWebsiteKompisEmailPreviewCopy(
  templateId: WebsiteKompisCommunicationTemplate["id"],
  t: (key: string) => string
): WebsiteKompisEmailPreviewCopy {
  const p = `platform.websiteKompisPlans.preview.${templateId}`;
  return {
    subject: t(`${p}.subject`),
    title: t(`${p}.title`),
    body: t(`${p}.body`),
    ctaLabel: t(`${p}.cta`),
  };
}
