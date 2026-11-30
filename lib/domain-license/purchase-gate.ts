/**
 * Domain capacity expansion gate (V25).
 * Capacity may increase only via verified payment fulfillment or authorized Platform admin provisioning.
 * Customer APP must never expand purchased_licenses without payment proof.
 */

export const DOMAIN_CAPACITY_EXPANSION_SOURCES = [
  "verified_payment_fulfillment",
  "platform_admin_provisioning",
] as const;

export type DomainCapacityExpansionSource =
  (typeof DOMAIN_CAPACITY_EXPANSION_SOURCES)[number];

export type DomainCapacityExpansionRequest = {
  organizationId: string;
  quantity: number;
  source: DomainCapacityExpansionSource;
  /** Required for verified_payment_fulfillment */
  paymentRef?: string | null;
  stripeEventId?: string | null;
  stripeInvoiceId?: string | null;
  /** Required for platform_admin_provisioning */
  adminReason?: string | null;
  actorUserId?: string | null;
  idempotencyKey?: string | null;
};

export type DomainCapacityExpansionDecision =
  | {
      ok: true;
      allowed: true;
      source: DomainCapacityExpansionSource;
      quantity: number;
    }
  | {
      ok: false;
      allowed: false;
      reason:
        | "quantity_invalid"
        | "organization_required"
        | "customer_purchase_blocked"
        | "payment_proof_required"
        | "admin_reason_required"
        | "unknown_source";
    };

/** Customer-facing action purchase_domain_license is permanently blocked at APP + Core gate. */
export const CUSTOMER_DOMAIN_LICENSE_PURCHASE_ALLOWED = false as const;

export function decideDomainCapacityExpansion(
  input: DomainCapacityExpansionRequest,
): DomainCapacityExpansionDecision {
  if (!input.organizationId?.trim()) {
    return { ok: false, allowed: false, reason: "organization_required" };
  }
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 50) {
    return { ok: false, allowed: false, reason: "quantity_invalid" };
  }

  if (input.source === "verified_payment_fulfillment") {
    const paymentOk =
      Boolean(input.paymentRef?.trim()) ||
      Boolean(input.stripeEventId?.startsWith("evt_")) ||
      Boolean(input.stripeInvoiceId?.startsWith("in_"));
    if (!paymentOk) {
      return { ok: false, allowed: false, reason: "payment_proof_required" };
    }
    return {
      ok: true,
      allowed: true,
      source: "verified_payment_fulfillment",
      quantity: input.quantity,
    };
  }

  if (input.source === "platform_admin_provisioning") {
    if (!input.adminReason || input.adminReason.trim().length < 8) {
      return { ok: false, allowed: false, reason: "admin_reason_required" };
    }
    return {
      ok: true,
      allowed: true,
      source: "platform_admin_provisioning",
      quantity: input.quantity,
    };
  }

  return { ok: false, allowed: false, reason: "unknown_source" };
}

/**
 * Caller audit — every known path that could invoke purchase_domain_license.
 * Customer APP route must refuse; Core candidate must refuse without payment/admin.
 */
export const DOMAIN_LICENSE_PURCHASE_CALLER_AUDIT = [
  {
    path: "app/api/app/domains/action/route.ts",
    role: "customer_app",
    status: "refused_by_domainActionRefusal",
  },
  {
    path: "lib/domain-license/index.ts#performDomainLicenseAction",
    role: "shared_rpc_client",
    status: "must_not_be_called_for_purchase_from_app",
  },
  {
    path: "supabase/.../perform_domain_license_action purchase_domain_license",
    role: "core_rpc",
    status: "legacy_open_increment — gate via YES_V25_DOMAIN_PURCHASE_PAYMENT_GATE",
  },
  {
    path: "supabase/.../phase510 purchase_domain_license proxy",
    role: "core_rpc_proxy",
    status: "delegates_to_perform_domain_license_action",
  },
  {
    path: "components/app/domain-license/DomainLicenseCenterPanel.tsx",
    role: "customer_ui",
    status: "no_purchase_cta",
  },
] as const;
