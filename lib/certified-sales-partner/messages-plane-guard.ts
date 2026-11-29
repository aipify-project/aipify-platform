/**
 * Fail-closed ledger-plane guard for Certified Sales Partner (CSP) messages.
 *
 * CSP messages live on the `csp_aipify` plane (Aipify certified free program).
 * A request that names a tenant commercial plane must never reach CSP message RPCs.
 * No license activation, no cross-plane merge. The plane is optional on the wire
 * (default = csp_aipify) so existing clients are unaffected.
 */
import { assertLedgerPlanesIsolated } from "../sales-partner-commercial-license/isolation";

export type CspMessagesPlaneGuardResult =
  | { ok: true }
  | { ok: false; status: 400 | 403; error: "invalid_ledger_plane" | "aipify_program_mixed_with_tenant" };

export function guardCspMessagesLedgerPlane(requestedPlane: unknown): CspMessagesPlaneGuardResult {
  if (requestedPlane === undefined || requestedPlane === null || requestedPlane === "") {
    return { ok: true };
  }
  if (requestedPlane !== "csp_aipify" && requestedPlane !== "tenant_commercial") {
    return { ok: false, status: 400, error: "invalid_ledger_plane" };
  }
  const check = assertLedgerPlanesIsolated({
    programKind: "aipify_certified_free",
    ledgerPlane: requestedPlane,
  });
  if (!check.ok) {
    return { ok: false, status: 403, error: "aipify_program_mixed_with_tenant" };
  }
  return { ok: true };
}
