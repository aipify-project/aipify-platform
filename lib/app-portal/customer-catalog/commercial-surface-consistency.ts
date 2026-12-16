/**
 * Shared commercial surface consistency — one sealed knowledge + reconcile path
 * for Platform / APP / Seller / Grow / Kompis consumers. No parallel pricing engines.
 */

import {
  getCommercialProductKnowledge,
  listCommercialProductKnowledge,
} from "@/lib/app-commerce/commercial-product-knowledge";
import {
  COMMERCE_PRODUCT_ACTIVATION_POLICY_V3,
  type CommerceProductFamily,
} from "@/lib/app-commerce/commerce-product-activation-policy";
import {
  reconcileSealedCatalogAgainstCanonical,
  type CatalogReconcileReport,
} from "./manifest-core-reconcile";
import { listPresentInCatalogSealedFamilies } from "./sealed-family-display";
import { buildSealedAddonCatalogProducts } from "./sealed-addon-catalog";

export type CommercialSurfaceConsistencySnapshot = {
  reconcile: CatalogReconcileReport;
  families: CommerceProductFamily[];
  familyPlanCounts: Record<string, number>;
  addonProductIds: string[];
  /** Families present in sealed catalog but missing from activation policy — must be empty. */
  activationGaps: string[];
  purchaseBlockedFamilies: CommerceProductFamily[];
  ok: boolean;
};

/** Read-only snapshot for dashboards / audits — never invents amounts. */
export function buildCommercialSurfaceConsistencySnapshot(): CommercialSurfaceConsistencySnapshot {
  const families = listPresentInCatalogSealedFamilies();
  const familyPlanCounts: Record<string, number> = {};
  for (const family of families) {
    familyPlanCounts[family] = getCommercialProductKnowledge(family).plans.length;
  }
  const addons = buildSealedAddonCatalogProducts(new Set());
  const reconcile = reconcileSealedCatalogAgainstCanonical();
  const policyFamilies = new Set(COMMERCE_PRODUCT_ACTIVATION_POLICY_V3.map((r) => r.family));
  const activationGaps = families.filter((f) => !policyFamilies.has(f));
  const purchaseBlockedFamilies = COMMERCE_PRODUCT_ACTIVATION_POLICY_V3.filter(
    (r) => !r.mayOpenPurchase,
  ).map((r) => r.family);
  return {
    reconcile,
    families,
    familyPlanCounts,
    addonProductIds: addons.map((p) => p.id),
    activationGaps,
    purchaseBlockedFamilies,
    ok: reconcile.ok && activationGaps.length === 0,
  };
}

export function listSharedCommercialKnowledgeFamilies(): ReturnType<
  typeof listCommercialProductKnowledge
> {
  return listCommercialProductKnowledge();
}
