/**
 * Automated Sales Partner / seller communication catalog (Agent 3 ↔ Agent 4).
 * Tenant branding + locale from merchant configuration — no Aipify-specific hardcoding.
 * Transport OFF until shared YES.
 */

export const SELLER_LIFECYCLE_EMAIL_EVENTS = [
  "seller_application_received",
  "seller_approved",
  "seller_rejected",
  "seller_suspended",
  "seller_reactivated",
  "seller_academy_access",
  "seller_certification_completed",
  "seller_certificate_issued",
  "seller_first_registered_sale",
  "seller_commission_qualification",
  "seller_commission_available_payout",
  "seller_manual_payout_completed",
  "seller_refund_chargeback_adjustment",
] as const;

export type SellerLifecycleEmailEvent = (typeof SELLER_LIFECYCLE_EMAIL_EVENTS)[number];

export type SellerLifecycleEventDefinition = {
  event: SellerLifecycleEmailEvent;
  contractual: boolean;
  marketingOptional: boolean;
  transportAllowed: false;
  /** Bridge into product-communication template keys when present. */
  productTemplateBridge:
    | "application_received"
    | "application_approved"
    | "application_rejected"
    | "academy_progress"
    | "sale_confirmed"
    | "commission_earned"
    | "commission_paid"
    | "commission_corrected"
    | "access_suspended"
    | "access_reactivated"
    | null;
};

export const SELLER_LIFECYCLE_CATALOG: readonly SellerLifecycleEventDefinition[] = [
  { event: "seller_application_received", contractual: true, marketingOptional: false, transportAllowed: false, productTemplateBridge: "application_received" },
  { event: "seller_approved", contractual: true, marketingOptional: false, transportAllowed: false, productTemplateBridge: "application_approved" },
  { event: "seller_rejected", contractual: true, marketingOptional: false, transportAllowed: false, productTemplateBridge: "application_rejected" },
  { event: "seller_suspended", contractual: true, marketingOptional: false, transportAllowed: false, productTemplateBridge: "access_suspended" },
  { event: "seller_reactivated", contractual: true, marketingOptional: false, transportAllowed: false, productTemplateBridge: "access_reactivated" },
  { event: "seller_academy_access", contractual: false, marketingOptional: true, transportAllowed: false, productTemplateBridge: "academy_progress" },
  { event: "seller_certification_completed", contractual: true, marketingOptional: false, transportAllowed: false, productTemplateBridge: "academy_progress" },
  { event: "seller_certificate_issued", contractual: true, marketingOptional: false, transportAllowed: false, productTemplateBridge: "academy_progress" },
  { event: "seller_first_registered_sale", contractual: true, marketingOptional: false, transportAllowed: false, productTemplateBridge: "sale_confirmed" },
  { event: "seller_commission_qualification", contractual: true, marketingOptional: false, transportAllowed: false, productTemplateBridge: "commission_earned" },
  { event: "seller_commission_available_payout", contractual: true, marketingOptional: false, transportAllowed: false, productTemplateBridge: "commission_earned" },
  { event: "seller_manual_payout_completed", contractual: true, marketingOptional: false, transportAllowed: false, productTemplateBridge: "commission_paid" },
  { event: "seller_refund_chargeback_adjustment", contractual: true, marketingOptional: false, transportAllowed: false, productTemplateBridge: "commission_corrected" },
] as const;

export function prepareSellerLifecycleDraft(input: {
  event: SellerLifecycleEmailEvent;
  locale: "en" | "no" | "sv" | "da" | "pl" | "uk" | "es";
  /** Merchant branding token from Product Center — never a hardcoded Aipify product name. */
  tenantBrandKey: string;
  recipientRef: string;
  correlationId: string;
}):
  | {
      ok: true;
      event: SellerLifecycleEmailEvent;
      locale: string;
      tenantBrandKey: string;
      recipientRef: string;
      idempotencyKey: string;
      deliveryAllowed: false;
    }
  | { ok: false; reason: string } {
  const def = SELLER_LIFECYCLE_CATALOG.find((r) => r.event === input.event);
  if (!def) return { ok: false, reason: "unknown_event" };
  const tenantBrandKey = input.tenantBrandKey.trim();
  if (!tenantBrandKey) return { ok: false, reason: "tenant_brand_required" };
  const recipientRef = input.recipientRef.trim();
  if (!recipientRef || recipientRef.includes("@")) {
    return { ok: false, reason: "recipient_ref_invalid" };
  }
  return {
    ok: true,
    event: input.event,
    locale: input.locale,
    tenantBrandKey,
    recipientRef,
    idempotencyKey: `seller-lifecycle:${input.event}:${input.correlationId}:${recipientRef}`,
    deliveryAllowed: false,
  };
}
