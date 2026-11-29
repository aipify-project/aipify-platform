/**
 * Global email channel ownership — avoid duplicate payment receipts.
 * Stripe (configured by owner) owns payment receipts and refund confirmations.
 * Aipify Core owns product activation, welcome, seller, Academy, commission, etc.
 * No send without separate YES. Product of Aipify required on Core system messages.
 */

import { SALES_PARTNER_EMAIL_TEMPLATES } from "./email-templates";

export const STRIPE_OWNED_EMAIL_EVENTS = [
  "payment_receipt",
  "successful_payment",
  "refund_confirmation",
  "invoice_pdf",
] as const;

/** Core must never send these — Stripe already delivers them. */
export const AIPIFY_CORE_FORBIDDEN_DUPLICATE_PAYMENT_TEMPLATES = [
  "invoice_receipt",
] as const;

export const AIPIFY_CORE_PRODUCT_EMAIL_CATEGORIES = [
  "lifecycle",
  "academy",
  "commission",
  "capacity",
  "communication",
  "subscription",
  "optional",
] as const;

export type EmailChannelOwner = "stripe" | "aipify_core" | "agent1_billing_gate";

export function resolveSalesPartnerEmailChannelOwner(templateKey: string): EmailChannelOwner {
  if (
    (AIPIFY_CORE_FORBIDDEN_DUPLICATE_PAYMENT_TEMPLATES as readonly string[]).includes(templateKey)
  ) {
    return "stripe";
  }
  const template = SALES_PARTNER_EMAIL_TEMPLATES.find((t) => t.key === templateKey);
  if (!template) return "aipify_core";
  if (template.category === "payment" && templateKey === "invoice_receipt") return "stripe";
  if (template.status === "depends_agent1_billing" && template.category === "subscription") {
    return "agent1_billing_gate";
  }
  if (template.category === "payment") {
    // Seller payout / payment-details prompts — Core, not Stripe checkout receipts.
    return "aipify_core";
  }
  return "aipify_core";
}

export function assertNoDuplicatePaymentReceiptSend(templateKey: string): void {
  if (resolveSalesPartnerEmailChannelOwner(templateKey) === "stripe") {
    throw new Error(`stripe_owned_template_blocked:${templateKey}`);
  }
}

export const SALES_PARTNER_EMAIL_CHANNEL_CONTRACT = {
  stripeBrandColor: "#7355E7",
  stripeAccentColor: "#6D4CDD",
  stripeHandlesSuccessfulPayments: true,
  stripeHandlesRefunds: true,
  billingDomainPendingDns: "billing.aipify.ai",
  aipifyCoreOwnsProductMessages: true,
  productOfAipifyRequiredOnCoreMessages: true,
  transportAllowed: false as const,
  forbiddenDuplicatePaymentTemplates: AIPIFY_CORE_FORBIDDEN_DUPLICATE_PAYMENT_TEMPLATES,
} as const;
