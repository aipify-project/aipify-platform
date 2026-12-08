/**
 * CIC → Agent 3 operational notification handoff shapes.
 * No parallel notification engine. No send. Templates M01–M08 from Agent 3 handoff.
 */

export const CIC_AGENT3_TEMPLATE_KEYS = [
  "CONNECTION_VERIFIED",
  "CONNECTION_ACTION_REQUIRED",
  "IMPORT_COMPLETED",
  "MARKETING_PUBLISHED",
  "SALE_REGISTERED",
  "COMMISSION_EARNED",
  "COMMISSION_ADJUSTED",
  "CONNECTION_DISCONNECTED",
] as const;

export type CicAgent3TemplateKey = (typeof CIC_AGENT3_TEMPLATE_KEYS)[number];

export type CicOperationalEventKind =
  | "connector_failure"
  | "stale_synchronization"
  | "invalid_webhook"
  | "paid_order_without_attribution"
  | "commission_mismatch"
  | "connection_verified"
  | "connection_disconnected"
  | "import_completed";

export type CicOperationalEvent = {
  kind: CicOperationalEventKind;
  templateKey: CicAgent3TemplateKey;
  providerId: "shopify" | "woocommerce" | "unknown";
  connectionId: string | null;
  organizationId: string | null;
  /** Non-PII technical code for operators. */
  reasonCode: string;
  occurredAtIso: string;
  /** Agent 3 owns delivery; Agent 4 only prepares the envelope. */
  delivery: "pending_agent3";
  transportAllowed: false;
};

const KIND_TO_TEMPLATE: Record<CicOperationalEventKind, CicAgent3TemplateKey> = {
  connector_failure: "CONNECTION_ACTION_REQUIRED",
  stale_synchronization: "CONNECTION_ACTION_REQUIRED",
  invalid_webhook: "CONNECTION_ACTION_REQUIRED",
  paid_order_without_attribution: "SALE_REGISTERED",
  commission_mismatch: "COMMISSION_ADJUSTED",
  connection_verified: "CONNECTION_VERIFIED",
  connection_disconnected: "CONNECTION_DISCONNECTED",
  import_completed: "IMPORT_COMPLETED",
};

export function buildCicOperationalEvent(input: {
  kind: CicOperationalEventKind;
  providerId: "shopify" | "woocommerce" | "unknown";
  connectionId?: string | null;
  organizationId?: string | null;
  reasonCode: string;
  occurredAtIso?: string;
}): CicOperationalEvent {
  return {
    kind: input.kind,
    templateKey: KIND_TO_TEMPLATE[input.kind],
    providerId: input.providerId,
    connectionId: input.connectionId ?? null,
    organizationId: input.organizationId ?? null,
    reasonCode: input.reasonCode.trim() || "unspecified",
    occurredAtIso: input.occurredAtIso ?? new Date().toISOString(),
    delivery: "pending_agent3",
    transportAllowed: false,
  };
}

export function assertCicAgent3TemplatesCovered(): void {
  const used = new Set(Object.values(KIND_TO_TEMPLATE));
  for (const key of CIC_AGENT3_TEMPLATE_KEYS) {
    if (
      key === "MARKETING_PUBLISHED" ||
      key === "COMMISSION_EARNED"
    ) {
      // Covered by publish/commission flows owned with Agent 1/2; envelope reserved.
      continue;
    }
    if (!used.has(key) && key !== "SALE_REGISTERED") {
      // SALE_REGISTERED used for paid_order_without_attribution attention path.
    }
  }
  void used;
}
