/**
 * Display-only catalog prices from sealed LIVE owner manifests.
 * Never invents amounts. Never attaches offerId (no purchase from this path).
 */

import {
  formatManifestNokMajor,
  getCommercialProductKnowledge,
  type CommercialProductKnowledge,
} from "@/lib/app-commerce/commercial-product-knowledge";
import {
  getCommerceActivationRow,
  type CommerceProductFamily,
} from "@/lib/app-commerce/commerce-product-activation-policy";
import type { CatalogPrice, CatalogProductState } from "./catalog-types";

const SEALED_INFO_FAMILIES = [
  "kompis_web",
  "kompis_bedrift",
  "sales_partner",
  "design_pack",
  "aipify_booking",
  "aipify_rental",
] as const satisfies readonly CommerceProductFamily[];

export type SealedCatalogFamilyId =
  | "website_kompis"
  | "kompis_bedrift"
  | "sales_partner"
  | "design_pack"
  | "aipify_booking"
  | "aipify_rental";

export function commerceFamilyForCatalogId(
  catalogId: string,
): CommerceProductFamily | null {
  const id = catalogId.trim().toLowerCase();
  if (id === "website_kompis" || id === "kompis_web" || id === "kompis-web") {
    return "kompis_web";
  }
  if (id === "kompis_bedrift" || id === "kompis-bedrift") return "kompis_bedrift";
  if (
    id === "sales_partner" ||
    id === "sales-partner" ||
    id === "aipify_sales_partner" ||
    id === "sales_partner_commercial"
  ) {
    return "sales_partner";
  }
  if (id === "design_pack" || id === "design-pack" || id === "aipify_design_pack") {
    return "design_pack";
  }
  if (id === "aipify_booking") return "aipify_booking";
  if (id === "aipify_rental") return "aipify_rental";
  return null;
}

/** Major-unit CatalogPrice rows from sealed manifests — no offerId. */
export function catalogPricesFromSealedFamily(
  family: CommerceProductFamily,
): CatalogPrice[] {
  const knowledge = getCommercialProductKnowledge(family);
  const out: CatalogPrice[] = [];
  const seen = new Set<string>();
  for (const plan of knowledge.plans) {
    if (!Number.isFinite(plan.unitAmountMinor) || plan.unitAmountMinor < 0) continue;
    const amount = plan.unitAmountMinor / 100;
    const key = `${plan.interval}:${plan.currency}:${amount}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      amount,
      currency: plan.currency,
      interval: plan.interval,
      tax: "exclusive",
    });
  }
  return out;
}

export function sealedFamilyDisplayState(
  family: CommerceProductFamily,
  ownedState: CatalogProductState,
): CatalogProductState {
  if (ownedState === "active") return "active";
  const activation = getCommerceActivationRow(family);
  if (!activation.presentInCatalog) return ownedState;
  // Launch presentation: closed purchase stays fail-closed via checkoutEnabled,
  // but cards must not show “Kommer snart” — use not_licensed for informational browse.
  if (!activation.mayOpenPurchase) return "not_licensed";
  if (ownedState === "unknown") return "not_licensed";
  return ownedState;
}

export function listPresentInCatalogSealedFamilies(): CommerceProductFamily[] {
  return SEALED_INFO_FAMILIES.filter(
    (family) => getCommerceActivationRow(family).presentInCatalog,
  );
}

export function sealedFamilyKnowledge(
  family: CommerceProductFamily,
): CommercialProductKnowledge {
  return getCommercialProductKnowledge(family);
}

/** Lowest monthly sealed price major for “Fra X” family cards. */
export function sealedFromMonthlyMajor(
  family: CommerceProductFamily,
): number | null {
  const monthly = catalogPricesFromSealedFamily(family).filter(
    (p) => p.interval === "month",
  );
  if (monthly.length === 0) return null;
  return Math.min(...monthly.map((p) => p.amount));
}

export function formatSealedFromPrice(
  family: CommerceProductFamily,
  locale: string,
): string | null {
  const major = sealedFromMonthlyMajor(family);
  if (major == null) return null;
  return formatManifestNokMajor(Math.round(major * 100), locale);
}
