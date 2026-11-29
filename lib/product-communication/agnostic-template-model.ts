/**
 * Product-agnostic system communication template model (Agent 4).
 * Global standards + optional product/locale overrides.
 * Product Center supplies name/link/logo/capacity. Agent 3 owns outbox/transport.
 * Agent 1 owns billing rule dates. No send from this module.
 */

export const PRODUCT_COMMUNICATION_TRANSPORT_ALLOWED = false as const;

/** Approved billing communication standard — templates read Core dates; never hardcode 3-day grace copy. */
export const APPROVED_BILLING_COMMUNICATION_STANDARD = {
  stripeSmartRetriesMax: 8,
  stripeSmartRetriesWindowDays: 14,
  renewalReminderDaysBefore: 7,
  failedRenewalExtraAccessDays: 5,
  suspendAfterExtraAccess: true,
  reactivateOnConfirmedPayment: true,
  noBindingTerm: true,
  cancelAtPaidPeriodEnd: true,
  /** Legacy product-specific 3-day payment-grace messaging must not be reintroduced. */
  forbiddenLegacyGraceDays: 3,
  stripeOwnsReceiptsAndRefunds: true,
  coreOwnsProductAccessNotices: true,
  agent3OwnsOutboxTransport: true,
} as const;

export const PRODUCT_OF_AIPIFY_UTM = {
  baseUrl: "https://aipify.ai",
  source: "aipify_product",
  mediumEmail: "email",
  campaign: "product_of_aipify",
} as const;

export type ProductCommunicationEventKey =
  | "welcome"
  | "product_activated"
  | "capacity_near_limit"
  | "capacity_reached"
  | "plan_upgraded"
  | "plan_downgraded"
  | "access_suspended"
  | "access_reactivated"
  | "seller_invitation"
  | "application_received"
  | "application_approved"
  | "application_rejected"
  | "academy_progress"
  | "sale_confirmed"
  | "commission_earned"
  | "commission_corrected"
  | "commission_paid"
  | "payout_details_missing"
  | "new_marketing_material"
  | "seller_message_notice"
  | "renewal_reminder"
  | "renewal_failed_extra_access"
  | "access_suspended_after_failed_renewal";

export type ProductCommunicationTemplatePlane = "global_standard" | "product_override";

export type ProductCommunicationTemplateDefinition = {
  eventKey: ProductCommunicationEventKey;
  plane: ProductCommunicationTemplatePlane;
  /** Null = applies to all products via Product Center metadata. */
  productKey: string | null;
  contractual: boolean;
  marketingOptional: boolean;
  owner: "aipify_core" | "stripe" | "agent1_billing_gate";
  requiresConfirmedStatus: boolean;
  transportAllowed: false;
};

export const PRODUCT_COMMUNICATION_GLOBAL_TEMPLATES: readonly ProductCommunicationTemplateDefinition[] =
  [
    { eventKey: "welcome", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "aipify_core", requiresConfirmedStatus: false, transportAllowed: false },
    { eventKey: "product_activated", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "aipify_core", requiresConfirmedStatus: true, transportAllowed: false },
    { eventKey: "capacity_near_limit", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "aipify_core", requiresConfirmedStatus: true, transportAllowed: false },
    { eventKey: "capacity_reached", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "aipify_core", requiresConfirmedStatus: true, transportAllowed: false },
    { eventKey: "plan_upgraded", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "aipify_core", requiresConfirmedStatus: true, transportAllowed: false },
    { eventKey: "plan_downgraded", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "aipify_core", requiresConfirmedStatus: true, transportAllowed: false },
    { eventKey: "access_suspended", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "aipify_core", requiresConfirmedStatus: true, transportAllowed: false },
    { eventKey: "access_reactivated", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "aipify_core", requiresConfirmedStatus: true, transportAllowed: false },
    { eventKey: "seller_invitation", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "aipify_core", requiresConfirmedStatus: false, transportAllowed: false },
    { eventKey: "application_received", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "aipify_core", requiresConfirmedStatus: false, transportAllowed: false },
    { eventKey: "application_approved", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "aipify_core", requiresConfirmedStatus: true, transportAllowed: false },
    { eventKey: "application_rejected", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "aipify_core", requiresConfirmedStatus: true, transportAllowed: false },
    { eventKey: "academy_progress", plane: "global_standard", productKey: null, contractual: false, marketingOptional: true, owner: "aipify_core", requiresConfirmedStatus: false, transportAllowed: false },
    { eventKey: "sale_confirmed", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "aipify_core", requiresConfirmedStatus: true, transportAllowed: false },
    { eventKey: "commission_earned", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "aipify_core", requiresConfirmedStatus: true, transportAllowed: false },
    { eventKey: "commission_corrected", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "aipify_core", requiresConfirmedStatus: true, transportAllowed: false },
    { eventKey: "commission_paid", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "aipify_core", requiresConfirmedStatus: true, transportAllowed: false },
    { eventKey: "payout_details_missing", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "aipify_core", requiresConfirmedStatus: false, transportAllowed: false },
    { eventKey: "new_marketing_material", plane: "global_standard", productKey: null, contractual: false, marketingOptional: true, owner: "aipify_core", requiresConfirmedStatus: false, transportAllowed: false },
    { eventKey: "seller_message_notice", plane: "global_standard", productKey: null, contractual: false, marketingOptional: true, owner: "aipify_core", requiresConfirmedStatus: false, transportAllowed: false },
    { eventKey: "renewal_reminder", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "agent1_billing_gate", requiresConfirmedStatus: true, transportAllowed: false },
    { eventKey: "renewal_failed_extra_access", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "agent1_billing_gate", requiresConfirmedStatus: true, transportAllowed: false },
    { eventKey: "access_suspended_after_failed_renewal", plane: "global_standard", productKey: null, contractual: true, marketingOptional: false, owner: "agent1_billing_gate", requiresConfirmedStatus: true, transportAllowed: false },
  ] as const;

export function buildProductOfAipifyHref(contentTemplateKey: string): string {
  const key = contentTemplateKey.trim().slice(0, 64) || "unknown";
  const u = new URL(PRODUCT_OF_AIPIFY_UTM.baseUrl);
  u.searchParams.set("utm_source", PRODUCT_OF_AIPIFY_UTM.source);
  u.searchParams.set("utm_medium", PRODUCT_OF_AIPIFY_UTM.mediumEmail);
  u.searchParams.set("utm_campaign", PRODUCT_OF_AIPIFY_UTM.campaign);
  u.searchParams.set("utm_content", key);
  return u.toString();
}

export function assertNoPersonOrTenantInProductOfAipifyHref(href: string): void {
  const u = new URL(href);
  for (const [k, v] of u.searchParams.entries()) {
    if (/tenant|org|user|email|customer|person/i.test(k) || /@/.test(v)) {
      throw new Error(`product_of_aipify_pii_forbidden:${k}`);
    }
  }
}

/** Legacy Kompis-specific 3-day grace template id — keep for map/migration; do not send. */
export const LEGACY_KOMPIS_PAYMENT_GRACE_TEMPLATE_ID = "payment_grace_3_days" as const;

export function isLegacyForbiddenGraceTemplate(templateId: string): boolean {
  return templateId.trim() === LEGACY_KOMPIS_PAYMENT_GRACE_TEMPLATE_ID;
}

export function resolveTemplateForProduct(input: {
  eventKey: ProductCommunicationEventKey;
  productKey: string;
  overrides?: readonly ProductCommunicationTemplateDefinition[];
}): ProductCommunicationTemplateDefinition | null {
  const override = (input.overrides ?? []).find(
    (t) =>
      t.plane === "product_override" &&
      t.eventKey === input.eventKey &&
      t.productKey === input.productKey,
  );
  if (override) return override;
  return (
    PRODUCT_COMMUNICATION_GLOBAL_TEMPLATES.find((t) => t.eventKey === input.eventKey) ?? null
  );
}
