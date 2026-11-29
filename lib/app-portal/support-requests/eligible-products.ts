import type { KompisProductAccessRead } from "@/lib/commercial-packages/portfolio-presentation";
import {
  buildSupportProductOptionsFromAccess,
  type SupportProductLabelMap,
} from "./context-dto";
import type { SupportProductOption } from "./types";

export type SupportEligibleProductLabels = {
  kompisWeb: string;
  kompisBedrift: string;
  salesPartner: string;
};

/**
 * Active workspace entitlements only — not the global catalog.
 * Delegates to the Agent 3 support context ownership contract.
 */
export function buildSupportEligibleProducts(
  access: KompisProductAccessRead,
  labels: SupportEligibleProductLabels,
): SupportProductOption[] {
  const map: SupportProductLabelMap = {
    kompis_web: labels.kompisWeb,
    kompis_bedrift: labels.kompisBedrift,
    sales_partner: labels.salesPartner,
  };
  return buildSupportProductOptionsFromAccess(access, map).items;
}
