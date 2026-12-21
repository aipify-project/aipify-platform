/**
 * Sales Partner global system-email engine (Agent 4).
 * Renderer + event contract only. Transport/outbox owned by existing Core.
 * Staging/production send stay fail-closed until separate owner YES.
 */

import {
  SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED,
  SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED,
} from "./constants";
import { resolveSalesPartnerEmailChannelOwner } from "./email-channel-ownership";
import {
  SALES_PARTNER_EMAIL_TEMPLATES,
  getSalesPartnerEmailTemplate,
  renderSalesPartnerSystemEmail,
  type RenderSalesPartnerEmailInput,
  type RenderSalesPartnerEmailResult,
  type SalesPartnerEmailTemplateDefinition,
} from "./email-templates";
import type { SalesPartnerWhiteLabelBranding } from "./white-label";

export { SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED };

export type SalesPartnerEmailDeliveryStatus =
  | "preview_only"
  | "queued"
  | "accepted_by_transport"
  | "delivered"
  | "bounced"
  | "failed"
  | "suppressed"
  | "blocked_send_not_activated";

export type SalesPartnerEmailEvidence =
  | { kind: "preview" }
  | { kind: "transport"; providerMessageId: string; acceptedAt: string }
  | { kind: "settlement"; settlementId: string; confirmedPaidAt: string }
  | { kind: "billing"; invoiceId: string; source: "agent1_sor" }
  | { kind: "license"; entitlementActiveAt: string };

export type SalesPartnerEmailDispatchRequest = {
  templateKey: string;
  locale: string;
  branding: SalesPartnerWhiteLabelBranding;
  recipientHash: string;
  organizationIdHash: string;
  programKey: string;
  eventId: string;
  entityId: string;
  variables?: Record<string, string>;
  ctaHref?: string | null;
  evidence: SalesPartnerEmailEvidence;
  /** Optional notification — must not disable required transactional templates. */
  optionalEnabled?: boolean;
};

export type SalesPartnerEmailDispatchResult =
  | {
      ok: true;
      mode: "preview" | "staging_blocked" | "send_blocked";
      deliveryStatus: SalesPartnerEmailDeliveryStatus;
      idempotencyKey: string;
      rendered: Extract<RenderSalesPartnerEmailResult, { ok: true }>;
      template: SalesPartnerEmailTemplateDefinition;
    }
  | {
      ok: false;
      reason:
        | "unknown_template"
        | "unsafe_cta"
        | "missing_locale_copy"
        | "optional_disabled"
        | "missing_settlement_evidence"
        | "missing_billing_evidence"
        | "missing_license_evidence"
        | "recipient_missing"
        | "stripe_owned_template";
    };

export function buildSalesPartnerEmailIdempotencyKey(input: {
  organizationIdHash: string;
  programKey: string;
  eventId: string;
  entityId: string;
  recipientHash: string;
  templateKey: string;
  templateVersion?: string;
}): string {
  return [
    "sp_email",
    input.organizationIdHash.slice(0, 32),
    input.programKey.trim() || "tenant_commercial",
    input.eventId.trim(),
    input.entityId.trim(),
    input.recipientHash.slice(0, 32),
    input.templateKey.trim(),
    input.templateVersion ?? "v1",
  ].join(":");
}

/**
 * commission_paid may only dispatch when settlement evidence is present.
 * earned ≠ paid.
 */
export function assertCommissionPaidEvidence(
  templateKey: string,
  evidence: SalesPartnerEmailEvidence,
): boolean {
  if (templateKey !== "commission_paid") return true;
  return evidence.kind === "settlement" && Boolean(evidence.settlementId && evidence.confirmedPaidAt);
}

export function assertInvoiceEvidence(
  templateKey: string,
  evidence: SalesPartnerEmailEvidence,
): boolean {
  if (templateKey !== "invoice_receipt") return true;
  return evidence.kind === "billing" && Boolean(evidence.invoiceId);
}

export function assertSubscriptionWelcomeEvidence(
  templateKey: string,
  evidence: SalesPartnerEmailEvidence,
): boolean {
  if (templateKey !== "sales_partner_subscription_welcome") return true;
  return evidence.kind === "license" && Boolean(evidence.entitlementActiveAt);
}

export function listSalesPartnerEmailLibrary(): SalesPartnerEmailTemplateDefinition[] {
  return [...SALES_PARTNER_EMAIL_TEMPLATES];
}

export function prepareSalesPartnerEmailDispatch(
  input: SalesPartnerEmailDispatchRequest,
): SalesPartnerEmailDispatchResult {
  if (!input.recipientHash.trim()) {
    return { ok: false, reason: "recipient_missing" };
  }

  const template = getSalesPartnerEmailTemplate(input.templateKey);
  if (!template) return { ok: false, reason: "unknown_template" };

  // Stripe owns payment receipts/refunds — Core must never dispatch duplicates.
  if (resolveSalesPartnerEmailChannelOwner(input.templateKey) === "stripe") {
    return { ok: false, reason: "stripe_owned_template" };
  }

  if (!template.required && input.optionalEnabled === false) {
    return { ok: false, reason: "optional_disabled" };
  }

  if (!assertCommissionPaidEvidence(input.templateKey, input.evidence)) {
    return { ok: false, reason: "missing_settlement_evidence" };
  }
  if (!assertInvoiceEvidence(input.templateKey, input.evidence)) {
    return { ok: false, reason: "missing_billing_evidence" };
  }
  if (!assertSubscriptionWelcomeEvidence(input.templateKey, input.evidence)) {
    return { ok: false, reason: "missing_license_evidence" };
  }

  const renderInput: RenderSalesPartnerEmailInput = {
    templateKey: input.templateKey,
    locale: input.locale,
    branding: input.branding,
    variables: input.variables,
    ctaHref: input.ctaHref,
  };
  const rendered = renderSalesPartnerSystemEmail(renderInput);
  if (!rendered.ok) return { ok: false, reason: rendered.reason };

  const idempotencyKey = buildSalesPartnerEmailIdempotencyKey({
    organizationIdHash: input.organizationIdHash,
    programKey: input.programKey,
    eventId: input.eventId,
    entityId: input.entityId,
    recipientHash: input.recipientHash,
    templateKey: input.templateKey,
  });

  const sendOpen =
    SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED === true ||
    SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED === true;

  return {
    ok: true,
    mode: sendOpen ? "staging_blocked" : "preview",
    deliveryStatus: sendOpen ? "blocked_send_not_activated" : "preview_only",
    idempotencyKey,
    rendered,
    template,
  };
}

export function salesPartnerEmailSendGates(): {
  productionSend: false;
  stagingSend: false;
  transportOwner: "existing_core_outbox";
} {
  return {
    productionSend: false,
    stagingSend: false,
    transportOwner: "existing_core_outbox",
  };
}
