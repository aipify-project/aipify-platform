/**
 * Honest adapter readiness matrix for API / RESULT (no live claims).
 */

import { CIC_PROVIDER_IDS, type CicProviderId } from "./types";
import { buildPhaseAAdapterContract } from "./registry";
import { getCicAdapter } from "./adapters";

export type CicAdapterLaneStatus =
  | "CODE_READY"
  | "PENDING_STUB"
  | "NOT_STARTED";

export type CicAdapterStatusRow = {
  providerId: CicProviderId;
  lane: CicAdapterLaneStatus;
  authorize: string;
  listProducts: string;
  fetchAuthoritativePayment: string;
  liveBlockedReason: string;
};

export function listCicAdapterStatuses(): CicAdapterStatusRow[] {
  return CIC_PROVIDER_IDS.map((providerId) => {
    const adapter = getCicAdapter(providerId);
    const contract = adapter?.contract ?? buildPhaseAAdapterContract(providerId);
    const vertical = providerId === "shopify" || providerId === "woocommerce";
    return {
      providerId,
      lane: vertical ? "CODE_READY" : adapter ? "PENDING_STUB" : "NOT_STARTED",
      authorize: contract.authorize,
      listProducts: contract.listProducts,
      fetchAuthoritativePayment: contract.fetchAuthoritativePayment,
      liveBlockedReason: vertical
        ? "merchant_credentials_and_owner_yes_required"
        : "adapter_implementation_pending_phase_c",
    };
  });
}
