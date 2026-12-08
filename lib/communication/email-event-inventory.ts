/**
 * Aipify outbound email event inventory (Agent 3).
 * Honest coverage — not a claim that every surface sends.
 * Transport remains OFF until separate exact owner YES.
 */

import { SHARED_SYSTEM_EMAIL_EVENTS } from "./shared-system-email-events";

export type EmailEventOwner =
  | "agent_3_communication"
  | "agent_1_commerce"
  | "agent_4_sales_partner"
  | "provider_stripe"
  | "provider_auth"
  | "shared";

export type EmailEventChannel =
  | "system"
  | "support"
  | "feedback"
  | "seller"
  | "growth_partner"
  | "newsletter"
  | "security"
  | "billing_provider";

export type EmailFooterPolicy = "system_footer_marketing" | "system_footer_neutral" | "provider_exception";

export type EmailEventInventoryRow = {
  eventKey: string;
  channel: EmailEventChannel;
  owner: EmailEventOwner;
  footer: EmailFooterPolicy;
  transportReady: false;
  evidence: string;
  note: string;
};

/** Canonical inventory — extend when new events are wired; never invent Core events. */
export const AIPIFY_EMAIL_EVENT_INVENTORY: EmailEventInventoryRow[] = [
  ...SHARED_SYSTEM_EMAIL_EVENTS.map((eventKey) => ({
    eventKey,
    channel: (eventKey.startsWith("support_")
      ? "support"
      : eventKey.startsWith("feedback_")
        ? "feedback"
        : "seller") as EmailEventChannel,
    owner: "agent_3_communication" as const,
    footer:
      eventKey === "feedback_admin_reply" || eventKey.startsWith("support_")
        ? ("system_footer_neutral" as const)
        : ("system_footer_marketing" as const),
    transportReady: false as const,
    evidence: "lib/communication/shared-system-email-events.ts",
    note: "Shared outbox keys; transport OFF.",
  })),
  {
    eventKey: "sales_partner_program_system",
    channel: "seller",
    owner: "agent_4_sales_partner",
    footer: "system_footer_marketing",
    transportReady: false,
    evidence: "lib/sales-partner-commercial-product/email-templates.ts",
    note: "Merchant identity + Product of Aipify; send gated.",
  },
  {
    eventKey: "aipify_newsletter_twice_monthly",
    channel: "newsletter",
    owner: "agent_3_communication",
    footer: "system_footer_marketing",
    transportReady: false,
    evidence: "lib/communication/aipify-newsletter.ts",
    note: "Schedule/audience activation requires exact owner YES.",
  },
  {
    eventKey: "stripe_payment_receipt",
    channel: "billing_provider",
    owner: "provider_stripe",
    footer: "provider_exception",
    transportReady: false,
    evidence: "Agent 1 Stripe ownership",
    note: "Do not duplicate or intercept Stripe receipts for branding.",
  },
  {
    eventKey: "auth_password_reset",
    channel: "security",
    owner: "provider_auth",
    footer: "provider_exception",
    transportReady: false,
    evidence: "Supabase Auth templates",
    note: "Neutral attribution only where provider templates allow customization.",
  },
  {
    eventKey: "auth_verification",
    channel: "security",
    owner: "provider_auth",
    footer: "system_footer_neutral",
    transportReady: false,
    evidence: "provider_auth",
    note: "Mandatory notice — never attach recruitment CTA.",
  },
  {
    eventKey: "product_welcome",
    channel: "system",
    owner: "agent_3_communication",
    footer: "system_footer_neutral",
    transportReady: false,
    evidence: "lib/product-communication/agnostic-template-model.ts",
    note: "Contractual product notice; Agent 3 outbox.",
  },
  {
    eventKey: "product_activated",
    channel: "system",
    owner: "agent_3_communication",
    footer: "system_footer_neutral",
    transportReady: false,
    evidence: "lib/product-communication/agnostic-template-model.ts",
    note: "Coordinate activation messaging with Agent 1; no Stripe receipt duplicate.",
  },
  {
    eventKey: "growth_partner_lifecycle",
    channel: "growth_partner",
    owner: "shared",
    footer: "system_footer_marketing",
    transportReady: false,
    evidence: "lib/partner-communications-email/",
    note: "Aipify Growth Partner plane — separate from merchant sellers.",
  },
  {
    eventKey: "customer_lifecycle_catalog",
    channel: "system",
    owner: "agent_3_communication",
    footer: "system_footer_neutral",
    transportReady: false,
    evidence: "lib/communication/customer-lifecycle-events.ts",
    note: "Contractual customer lifecycle; payment-verified gate; no Stripe receipt duplicate.",
  },
  {
    eventKey: "seller_lifecycle_catalog",
    channel: "seller",
    owner: "agent_3_communication",
    footer: "system_footer_neutral",
    transportReady: false,
    evidence: "lib/communication/seller-lifecycle-events.ts",
    note: "Merchant-branded seller lifecycle; coordinates with Agent 4 templates.",
  },
  {
    eventKey: "operational_monitoring_catalog",
    channel: "system",
    owner: "agent_3_communication",
    footer: "system_footer_neutral",
    transportReady: false,
    evidence: "lib/communication/operational-monitoring/",
    note: "Mandatory Platform ops alerts; email/push remain disarmed until separate YES.",
  },
];

export function summarizeEmailEventInventory(): {
  total: number;
  transportReady: number;
  marketingFooter: number;
  neutralFooter: number;
  providerExceptions: number;
  transportGloballyAllowed: false;
} {
  return {
    total: AIPIFY_EMAIL_EVENT_INVENTORY.length,
    transportReady: AIPIFY_EMAIL_EVENT_INVENTORY.filter((r) => r.transportReady).length,
    marketingFooter: AIPIFY_EMAIL_EVENT_INVENTORY.filter(
      (r) => r.footer === "system_footer_marketing",
    ).length,
    neutralFooter: AIPIFY_EMAIL_EVENT_INVENTORY.filter(
      (r) => r.footer === "system_footer_neutral",
    ).length,
    providerExceptions: AIPIFY_EMAIL_EVENT_INVENTORY.filter(
      (r) => r.footer === "provider_exception",
    ).length,
    transportGloballyAllowed: false,
  };
}

export function footerPolicyForSharedEvent(
  eventKey: (typeof SHARED_SYSTEM_EMAIL_EVENTS)[number],
): EmailFooterPolicy {
  const row = AIPIFY_EMAIL_EVENT_INVENTORY.find((r) => r.eventKey === eventKey);
  return row?.footer ?? "system_footer_neutral";
}
