/**
 * Commercial + operational monitoring event contracts (Agent 3).
 * Source of intent for Platform / push / email alerts.
 * Core and Finance remain authoritative — no parallel financial logic.
 * Spec reference: AIPIFY_COMMERCIAL_AUTOMATION_OPERATIONAL_MONITORING_V1
 * (owner direction; implement against existing Presence + shared email infra).
 */

export const OPERATIONAL_SEVERITIES = ["critical", "warning", "informational"] as const;
export type OperationalSeverity = (typeof OPERATIONAL_SEVERITIES)[number];

export const OPERATIONAL_EVENT_KEYS = [
  // Commercial / finance-adjacent (notify only; Core/Finance own truth)
  "payment_received_entitlement_missing",
  "stripe_core_reconciliation_mismatch",
  "payment_failed",
  "invoice_or_receipt_missing",
  "seller_attribution_missing",
  "commission_calculation_missing",
  "commission_calculation_failed",
  "commission_ready_manual_payout",
  "integration_failure",
  "shopify_woocommerce_sync_failure",
  "unusual_ai_usage_or_cost",
  "product_activation_failure",
  "email_delivery_failed",
  "self_healing_unresolved",
] as const;

export type OperationalEventKey = (typeof OPERATIONAL_EVENT_KEYS)[number];

export type OperationalEventDefinition = {
  key: OperationalEventKey;
  severity: OperationalSeverity;
  /** Platform deep-link template — use opaque record refs only. */
  recordPathTemplate: string;
  /** Mandatory operational (not marketing). */
  mandatory: true;
  /** Owning plane for coordination — never invents Core writers. */
  authoritativeOwner: "core" | "finance" | "integrations" | "communication" | "reliability";
  channelsDefault: ReadonlyArray<"platform" | "push" | "email">;
};

export const OPERATIONAL_EVENT_CATALOG: readonly OperationalEventDefinition[] = [
  {
    key: "payment_received_entitlement_missing",
    severity: "critical",
    recordPathTemplate: "/platform/commercial/entitlements?ref={recordRef}",
    mandatory: true,
    authoritativeOwner: "finance",
    channelsDefault: ["platform", "push", "email"],
  },
  {
    key: "stripe_core_reconciliation_mismatch",
    severity: "critical",
    recordPathTemplate: "/platform/commercial/reconciliation?ref={recordRef}",
    mandatory: true,
    authoritativeOwner: "finance",
    channelsDefault: ["platform", "push", "email"],
  },
  {
    key: "payment_failed",
    severity: "warning",
    recordPathTemplate: "/platform/commercial/payments?ref={recordRef}",
    mandatory: true,
    authoritativeOwner: "finance",
    channelsDefault: ["platform", "push", "email"],
  },
  {
    key: "invoice_or_receipt_missing",
    severity: "warning",
    recordPathTemplate: "/platform/commercial/invoices?ref={recordRef}",
    mandatory: true,
    authoritativeOwner: "finance",
    channelsDefault: ["platform", "email"],
  },
  {
    key: "seller_attribution_missing",
    severity: "warning",
    recordPathTemplate: "/platform/commercial/attribution?ref={recordRef}",
    mandatory: true,
    authoritativeOwner: "finance",
    channelsDefault: ["platform", "email"],
  },
  {
    key: "commission_calculation_missing",
    severity: "warning",
    recordPathTemplate: "/platform/commercial/commissions?ref={recordRef}",
    mandatory: true,
    authoritativeOwner: "finance",
    channelsDefault: ["platform", "email"],
  },
  {
    key: "commission_calculation_failed",
    severity: "critical",
    recordPathTemplate: "/platform/commercial/commissions?ref={recordRef}",
    mandatory: true,
    authoritativeOwner: "finance",
    channelsDefault: ["platform", "push", "email"],
  },
  {
    key: "commission_ready_manual_payout",
    severity: "informational",
    recordPathTemplate: "/platform/commercial/payouts?ref={recordRef}",
    mandatory: true,
    authoritativeOwner: "finance",
    channelsDefault: ["platform", "email"],
  },
  {
    key: "integration_failure",
    severity: "critical",
    recordPathTemplate: "/platform/integrations?ref={recordRef}",
    mandatory: true,
    authoritativeOwner: "integrations",
    channelsDefault: ["platform", "push", "email"],
  },
  {
    key: "shopify_woocommerce_sync_failure",
    severity: "critical",
    recordPathTemplate: "/platform/integrations/commerce-sync?ref={recordRef}",
    mandatory: true,
    authoritativeOwner: "integrations",
    channelsDefault: ["platform", "push", "email"],
  },
  {
    key: "unusual_ai_usage_or_cost",
    severity: "warning",
    recordPathTemplate: "/platform/intelligence/usage?ref={recordRef}",
    mandatory: true,
    authoritativeOwner: "core",
    channelsDefault: ["platform", "email"],
  },
  {
    key: "product_activation_failure",
    severity: "critical",
    recordPathTemplate: "/platform/commercial/activations?ref={recordRef}",
    mandatory: true,
    authoritativeOwner: "core",
    channelsDefault: ["platform", "push", "email"],
  },
  {
    key: "email_delivery_failed",
    severity: "warning",
    recordPathTemplate: "/platform/communications/delivery?ref={recordRef}",
    mandatory: true,
    authoritativeOwner: "communication",
    channelsDefault: ["platform", "email"],
  },
  {
    key: "self_healing_unresolved",
    severity: "critical",
    recordPathTemplate: "/platform/reliability/self-healing?ref={recordRef}",
    mandatory: true,
    authoritativeOwner: "reliability",
    channelsDefault: ["platform", "push", "email"],
  },
] as const;

export function getOperationalEventDefinition(
  key: string,
): OperationalEventDefinition | null {
  return OPERATIONAL_EVENT_CATALOG.find((row) => row.key === key) ?? null;
}

export function buildOperationalRecordHref(
  def: OperationalEventDefinition,
  recordRef: string,
): string {
  const safe = recordRef.trim().slice(0, 128).replace(/[^a-zA-Z0-9_-]/g, "");
  return def.recordPathTemplate.replace("{recordRef}", safe || "unknown");
}
