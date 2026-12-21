/**
 * Display-only catalog prices from sealed LIVE owner manifests.
 * Never invents amounts. Purchase offerId is overlaid only when Core already published a matching price.
 */

import {
  formatManifestNokMajor,
  getCommercialProductKnowledge,
  type CommercialPlanKnowledge,
  type CommercialProductKnowledge,
} from "@/lib/app-commerce/commercial-product-knowledge";
import {
  getCommerceActivationRow,
  type CommerceProductFamily,
} from "@/lib/app-commerce/commerce-product-activation-policy";
import type {
  CatalogDisplayPlan,
  CatalogPrice,
  CatalogProduct,
  CatalogProductState,
} from "./catalog-types";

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

function tierIdFromManifestKey(manifestKey: string): string {
  return manifestKey.replace(/_month$|_year$|_one_time$/, "");
}

function shortPlanLabel(plan: CommercialPlanKnowledge): string {
  const fromDisplay = plan.displayProduct
    .replace(/^Sales Partner\s+/i, "")
    .replace(/^Buddy (Web|Business)\s+/i, "")
    .replace(/^Kompis (Web|Bedrift)\s+/i, "")
    .replace(/^Aipify (Booking|Rental)\s+/i, "")
    .replace(/^Design Pack\s*/i, "Design Pack")
    .trim();
  return fromDisplay || plan.capacityLabel;
}

function familiesWithQuoteTier(
  family: CommerceProductFamily,
): boolean {
  return (
    family === "sales_partner" ||
    family === "aipify_booking" ||
    family === "aipify_rental"
  );
}

/**
 * Authoritative sealed plan matrix for store display.
 * Always replaces incomplete/wrong Core price lists for known families.
 * Preserves Core offerId/variantKey when amount+interval+currency match.
 * Adds a display-only quote tier for SP / Booking / Rental (no invented amount).
 */
export function attachSealedFamilyDisplayMatrix(
  product: CatalogProduct,
  family: CommerceProductFamily,
): CatalogProduct {
  const knowledge = getCommercialProductKnowledge(family);
  if (knowledge.plans.length === 0) return product;

  const coreByKey = new Map<string, CatalogPrice>();
  for (const price of product.prices) {
    const key = `${price.interval}:${price.currency}:${price.amount}`;
    const existing = coreByKey.get(key);
    if (!existing || (price.offerId && !existing.offerId)) {
      coreByKey.set(key, price);
    }
  }

  const byTier = new Map<
    string,
    { label: string; quota: string; prices: CatalogPrice[] }
  >();
  for (const plan of knowledge.plans) {
    if (!Number.isFinite(plan.unitAmountMinor) || plan.unitAmountMinor <= 0) continue;
    const amount = plan.unitAmountMinor / 100;
    const tierId = tierIdFromManifestKey(plan.manifestKey);
    const core = coreByKey.get(`${plan.interval}:${plan.currency}:${amount}`);
    const price: CatalogPrice = {
      amount,
      currency: plan.currency,
      interval: plan.interval,
      tax: "exclusive",
      ...(core?.offerId ? { offerId: core.offerId } : {}),
      ...(core?.variantKey ? { variantKey: core.variantKey } : {}),
    };
    const group = byTier.get(tierId) ?? {
      label: shortPlanLabel(plan),
      quota: plan.capacityLabel,
      prices: [],
    };
    group.prices.push(price);
    byTier.set(tierId, group);
  }

  const plans: CatalogDisplayPlan[] = [];
  const flatPrices: CatalogPrice[] = [];
  for (const [id, group] of byTier) {
    group.prices.sort((a, b) => {
      const order = { month: 0, year: 1, one_time: 2 } as const;
      return order[a.interval] - order[b.interval];
    });
    flatPrices.push(...group.prices);
    plans.push({
      id,
      label: group.label,
      quota: group.quota,
      quotaKind: "unit_count",
      annualRenewsQuotaMonthly: false,
      prices: group.prices.map((price) => ({
        amount: price.amount,
        currency: price.currency,
        interval: price.interval,
        tax: price.tax ?? "exclusive",
        // Preserve Core offer/variant bindings — sealed matrix never invents purchasability.
        ...(price.offerId ? { offerId: price.offerId } : {}),
        ...(price.variantKey ? { variantKey: price.variantKey } : {}),
      })),
    });
  }
  plans.sort((a, b) => {
    const am = a.prices.find((p) => p.interval === "month")?.amount ?? Number.POSITIVE_INFINITY;
    const bm = b.prices.find((p) => p.interval === "month")?.amount ?? Number.POSITIVE_INFINITY;
    return am - bm;
  });

  if (familiesWithQuoteTier(family)) {
    // Enterprise Plus (quote): Booking/Rental 151+ objects · Sales Partner custom.
    const quoteQuota =
      family === "aipify_booking"
        ? "151+ bookable objects"
        : family === "aipify_rental"
          ? "151+ rental objects"
          : null;
    plans.push({
      id: `${family}_quote`,
      label: "Custom",
      quota: quoteQuota,
      quotaKind: quoteQuota ? "unit_count" : "none",
      annualRenewsQuotaMonthly: false,
      prices: [],
    });
  }

  if (flatPrices.length === 0 && plans.length === 0) return product;

  const hasPurchasableOffer = flatPrices.some((p) => Boolean(p.offerId));
  return {
    ...product,
    prices: flatPrices.length > 0 ? flatPrices : product.prices,
    plans: plans.length > 0 ? plans : product.plans,
    // Keep fail-closed: sealed matrix never invents checkoutEnabled.
    checkoutEnabled: product.checkoutEnabled && hasPurchasableOffer,
  };
}
