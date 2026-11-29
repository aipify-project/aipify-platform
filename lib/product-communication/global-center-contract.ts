/**
 * Global Product Communication Center contract (Agent 3).
 * Bridges legacy Kompis Web plan drafts → product-agnostic templates (Agent 4).
 * Agent 1 owns Product Center price/capacity; Agent 4 owns product copy;
 * Agent 3 owns outbox/transport (OFF). No parallel template engine.
 */

import {
  APPROVED_BILLING_COMMUNICATION_STANDARD,
  PRODUCT_COMMUNICATION_GLOBAL_TEMPLATES,
  PRODUCT_COMMUNICATION_TRANSPORT_ALLOWED,
  isLegacyForbiddenGraceTemplate,
  type ProductCommunicationEventKey,
  type ProductCommunicationTemplateDefinition,
} from "@/lib/product-communication/agnostic-template-model";
import {
  WEBSITE_KOMPIS_COMMUNICATION_TEMPLATES,
  type WebsiteKompisCommunicationTemplate,
  type WebsiteKompisCommunicationTemplateId,
} from "@/lib/website-kompis-plans";

export const GLOBAL_COMMUNICATION_CENTER_OWNER = "agent3_outbox_transport" as const;
export const GLOBAL_COMMUNICATION_TRANSPORT_ALLOWED = PRODUCT_COMMUNICATION_TRANSPORT_ALLOWED;

/** Legacy UI still shows planned NOK list prices — not Product Center truth. */
export const KOMPIS_PLAN_CATALOG_IS_PLANNED_ONLY = true as const;

export type LegacyTemplateVisibility = "active_draft" | "legacy_map_only" | "stripe_owned";

export type LegacyToGlobalTemplateMap = {
  legacyId: WebsiteKompisCommunicationTemplateId;
  visibility: LegacyTemplateVisibility;
  globalEventKey: ProductCommunicationEventKey | null;
  reason: string;
};

const LEGACY_EVENT_MAP: Record<
  WebsiteKompisCommunicationTemplateId,
  Omit<LegacyToGlobalTemplateMap, "legacyId">
> = {
  welcome_free: {
    visibility: "active_draft",
    globalEventKey: "welcome",
    reason: "Core product welcome — inherits global standard.",
  },
  quota_remaining_30: {
    visibility: "active_draft",
    globalEventKey: "capacity_near_limit",
    reason: "Capacity thresholds must come from Core product limits, not universal 30/10/0.",
  },
  quota_remaining_10: {
    visibility: "active_draft",
    globalEventKey: "capacity_near_limit",
    reason: "Capacity thresholds must come from Core product limits, not universal 30/10/0.",
  },
  quota_remaining_0: {
    visibility: "active_draft",
    globalEventKey: "capacity_reached",
    reason: "Capacity reached — Core product-specific ceiling.",
  },
  upgrade_confirmed: {
    visibility: "active_draft",
    globalEventKey: "plan_upgraded",
    reason: "Core owns access upgrade notice after Agent 1 fulfillment.",
  },
  invoice_paid: {
    visibility: "stripe_owned",
    globalEventKey: null,
    reason: "Stripe owns payment receipts — Core must not duplicate invoice_receipt.",
  },
  payment_failed: {
    visibility: "stripe_owned",
    globalEventKey: "renewal_failed_extra_access",
    reason: "Stripe owns failed-payment mail; Core may emit access notice after Agent 1 dates.",
  },
  payment_grace_3_days: {
    visibility: "legacy_map_only",
    globalEventKey: "renewal_failed_extra_access",
    reason: `Forbidden ${APPROVED_BILLING_COMMUNICATION_STANDARD.forbiddenLegacyGraceDays}-day grace copy — use approved ${APPROVED_BILLING_COMMUNICATION_STANDARD.failedRenewalExtraAccessDays}-day extra access standard.`,
  },
  reactivated: {
    visibility: "active_draft",
    globalEventKey: "access_reactivated",
    reason: "Core owns reactivation after confirmed payment (Agent 1).",
  },
};

export function mapLegacyKompisTemplate(
  template: WebsiteKompisCommunicationTemplate,
): LegacyToGlobalTemplateMap {
  const mapped = LEGACY_EVENT_MAP[template.id];
  if (isLegacyForbiddenGraceTemplate(template.id) || template.legacySupersededBy) {
    const visibility: LegacyTemplateVisibility =
      template.legacySupersededBy === "stripe_owned_payment_notice"
        ? "stripe_owned"
        : mapped.visibility === "active_draft"
          ? "legacy_map_only"
          : mapped.visibility;
    return { legacyId: template.id, ...mapped, visibility };
  }
  return { legacyId: template.id, ...mapped };
}

/** Templates operators may preview as Core drafts (not Stripe-owned, not forbidden grace). */
export function listActiveDraftLegacyTemplates(): WebsiteKompisCommunicationTemplate[] {
  return WEBSITE_KOMPIS_COMMUNICATION_TEMPLATES.filter((tpl) => {
    const map = mapLegacyKompisTemplate(tpl);
    return map.visibility === "active_draft";
  });
}

export function listLegacyMapOnlyTemplates(): WebsiteKompisCommunicationTemplate[] {
  return WEBSITE_KOMPIS_COMMUNICATION_TEMPLATES.filter((tpl) => {
    const map = mapLegacyKompisTemplate(tpl);
    return map.visibility !== "active_draft";
  });
}

export function listGlobalProductCommunicationTemplates(): readonly ProductCommunicationTemplateDefinition[] {
  return PRODUCT_COMMUNICATION_GLOBAL_TEMPLATES;
}

export function assertGlobalCommunicationNotSending(): void {
  if (GLOBAL_COMMUNICATION_TRANSPORT_ALLOWED) {
    throw new Error("global_communication_transport_unexpectedly_open");
  }
}
