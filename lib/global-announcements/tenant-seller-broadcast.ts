/**
 * Tenant-admin seller broadcast policy.
 * Tenant operators may address only their own authorized sellers on the
 * tenant_commercial plane. Never GACC global groups, never CSP/Aipify program
 * audiences, never other tenants. No mass-send. No email.
 *
 * Agent 4 owns Sales Partner panel design — this is the Core/API contract only.
 */

import { assertLedgerPlanesIsolated } from "@/lib/sales-partner-commercial-license/isolation";

export const TENANT_SELLER_BROADCAST_AUDIENCE = "own_authorized_sellers" as const;
export const TENANT_SELLER_BROADCAST_MASS_SEND = false as const;
export const TENANT_SELLER_BROADCAST_EMAIL_ALLOWED = false as const;

export type TenantSellerBroadcastDenial =
  | "missing_tenant"
  | "missing_program"
  | "cross_tenant"
  | "global_audience_forbidden"
  | "csp_plane_forbidden"
  | "unauthorized_seller"
  | "mass_send_forbidden"
  | "email_forbidden";

export function assertTenantSellerBroadcastScope(input: {
  operatorTenantId: string | null | undefined;
  targetTenantId: string | null | undefined;
  programId: string | null | undefined;
  audience: string | null | undefined;
  ledgerPlane: "tenant_commercial" | "csp_aipify" | string | null | undefined;
  sellerIds: string[];
  authorizedSellerIds: string[];
  massSend?: boolean;
  email?: boolean;
}): { ok: true } | { ok: false; error: TenantSellerBroadcastDenial } {
  const operatorTenantId = input.operatorTenantId?.trim() ?? "";
  const targetTenantId = input.targetTenantId?.trim() ?? "";
  const programId = input.programId?.trim() ?? "";
  if (!operatorTenantId) return { ok: false, error: "missing_tenant" };
  if (!programId) return { ok: false, error: "missing_program" };
  if (!targetTenantId || targetTenantId !== operatorTenantId) {
    return { ok: false, error: "cross_tenant" };
  }
  const audience = (input.audience ?? "").trim();
  if (audience && audience !== TENANT_SELLER_BROADCAST_AUDIENCE) {
    return { ok: false, error: "global_audience_forbidden" };
  }
  const plane = input.ledgerPlane ?? "tenant_commercial";
  if (plane !== "tenant_commercial") return { ok: false, error: "csp_plane_forbidden" };
  const isolation = assertLedgerPlanesIsolated({
    programKind: "tenant_commercial",
    ledgerPlane: "tenant_commercial",
  });
  if (!isolation.ok) return { ok: false, error: "csp_plane_forbidden" };
  if (input.massSend) return { ok: false, error: "mass_send_forbidden" };
  if (input.email) return { ok: false, error: "email_forbidden" };
  const allowed = new Set(input.authorizedSellerIds.filter(Boolean));
  for (const id of input.sellerIds) {
    if (!id || !allowed.has(id)) return { ok: false, error: "unauthorized_seller" };
  }
  return { ok: true };
}
