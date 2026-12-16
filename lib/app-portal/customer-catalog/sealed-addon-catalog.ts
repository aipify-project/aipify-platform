/**
 * Add-on family cards from canonical sealed manifests (storage, space packs, extra seat/domain).
 * Display-only — never attaches offerId. Checkout stays fail-closed until Core publishes offers + YES.
 */

import { STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1 } from "@/lib/app-commerce/stripe-live-owner-price-manifest-v1";
import { STRIPE_LIVE_SPACE_PACK_PRICE_MANIFEST_V2 } from "@/lib/app-commerce/stripe-live-space-pack-manifest-v2";
import { STRIPE_LIVE_STORAGE_PRICE_MANIFEST_V2 } from "@/lib/app-commerce/stripe-live-storage-manifest-v2";
import type {
  CatalogDisplayPlan,
  CatalogInterval,
  CatalogPlanPrice,
  CatalogProduct,
  CatalogProductState,
} from "./catalog-types";

export type SealedAddonProductKey =
  | "aipify_storage"
  | "faq_space_pack"
  | "product_space_pack"
  | "kompis_web_extra_domain"
  | "kompis_bedrift_extra_employee";

type ManifestSlice = {
  manifestKeyPrefix: string;
  rows: ReadonlyArray<{
    manifestKey: string;
    capacityLabel: string;
    interval: CatalogInterval;
    unitAmountMinor: number;
    currency: "NOK";
    featured?: boolean;
  }>;
};

function tierIdFromManifestKey(manifestKey: string): string {
  return manifestKey.replace(/_month$|_year$/, "");
}

function pricesFromMinorRows(
  rows: ManifestSlice["rows"],
): { prices: CatalogPlanPrice[]; plans: CatalogDisplayPlan[] } {
  const byTier = new Map<
    string,
    { label: string; prices: CatalogPlanPrice[]; featured: boolean }
  >();
  for (const row of rows) {
    const tierKey = tierIdFromManifestKey(row.manifestKey);
    const amount = row.unitAmountMinor / 100;
    const price: CatalogPlanPrice = {
      amount,
      currency: row.currency,
      interval: row.interval,
      tax: "exclusive",
    };
    const existing = byTier.get(tierKey) ?? {
      label: row.capacityLabel,
      prices: [],
      featured: false,
    };
    existing.prices.push(price);
    if (row.featured) existing.featured = true;
    byTier.set(tierKey, existing);
  }

  const flatPrices: CatalogPlanPrice[] = [];
  const plans: CatalogDisplayPlan[] = [];
  for (const [id, group] of byTier) {
    group.prices.sort((a, b) => (a.interval === "month" ? -1 : 1));
    flatPrices.push(...group.prices);
    plans.push({
      id,
      label: group.label,
      quota: group.label,
      quotaKind: "unit_count",
      annualRenewsQuotaMonthly: false,
      prices: group.prices,
      featured: group.featured || undefined,
    });
  }
  plans.sort((a, b) => {
    if (Boolean(a.featured) !== Boolean(b.featured)) return a.featured ? -1 : 1;
    const am = a.prices.find((p) => p.interval === "month")?.amount ?? 0;
    const bm = b.prices.find((p) => p.interval === "month")?.amount ?? 0;
    return am - bm;
  });
  return { prices: flatPrices, plans };
}

function sliceFromOwnerPrefix(prefix: string): ManifestSlice {
  const rows = STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1.filter((r) => r.manifestKey.startsWith(prefix)).map(
    (r) => ({
      manifestKey: r.manifestKey,
      capacityLabel: r.capacityLabel,
      interval: r.interval,
      unitAmountMinor: r.unitAmountMinor,
      currency: r.currency,
    }),
  );
  return { manifestKeyPrefix: prefix, rows };
}

function addonCard(input: {
  id: SealedAddonProductKey;
  titleKey: CatalogProduct["titleKey"];
  descriptionKey: CatalogProduct["descriptionKey"];
  dependsOnProductKeys: string[];
  slice: ManifestSlice;
  state?: CatalogProductState;
}): CatalogProduct {
  const { prices, plans } = pricesFromMinorRows(input.slice.rows);
  return {
    id: input.id,
    categoryId: "addons",
    titleKey: input.titleKey,
    title: null,
    descriptionKey: input.descriptionKey,
    description: null,
    imagePath: null,
    plans: plans.length > 1 ? plans : plans.length === 1 ? plans : undefined,
    state: input.state ?? "not_licensed",
    lifetime: false,
    prices,
    features: [],
    dependsOnProductKeys: input.dependsOnProductKeys,
    openHref: null,
    checkoutEnabled: false,
  };
}

const ADDON_ID_ALIASES: Readonly<Record<SealedAddonProductKey, readonly string[]>> = {
  aipify_storage: ["aipify_storage", "storage"],
  faq_space_pack: ["faq_space_pack"],
  product_space_pack: ["product_space_pack"],
  kompis_web_extra_domain: [
    "kompis_web_extra_domain",
    "buddy_web_extra_domain",
    "extra_domain",
  ],
  kompis_bedrift_extra_employee: [
    "kompis_bedrift_extra_employee",
    "buddy_business_extra_employee",
    "extra_employee",
  ],
};

function addonAlreadyPresent(
  key: SealedAddonProductKey,
  existingProductIds: ReadonlySet<string>,
): boolean {
  return ADDON_ID_ALIASES[key].some((id) => existingProductIds.has(id));
}

function sealedAddonByCanonicalKey(
  key: SealedAddonProductKey,
): CatalogProduct | null {
  return buildSealedAddonCatalogProducts(new Set()).find((p) => p.id === key) ?? null;
}

/**
 * When Core returns an add-on row without display prices (empty plans → “Etter avtale”),
 * overlay sealed manifest amounts for display only. Never attaches offerId / checkout.
 */
export function overlaySealedAddonDisplayPrices(product: CatalogProduct): CatalogProduct {
  const canonical = (Object.keys(ADDON_ID_ALIASES) as SealedAddonProductKey[]).find((key) =>
    ADDON_ID_ALIASES[key].includes(product.id),
  );
  if (!canonical) return product;
  const hasDisplayPrices = product.prices.some((p) => Number.isFinite(p.amount) && p.amount > 0);
  const hasPricedPlans = (product.plans ?? []).some((plan) =>
    plan.prices.some((p) => Number.isFinite(p.amount) && p.amount > 0),
  );
  if (hasDisplayPrices && hasPricedPlans) return product;

  const sealed = sealedAddonByCanonicalKey(canonical);
  if (!sealed) return product;
  return {
    ...product,
    prices: sealed.prices,
    plans: sealed.plans,
    // Preserve Core checkout/state; sealed overlay is display-only.
  };
}

/** Canonical add-on cards not already returned from Core billing offers. */
export function buildSealedAddonCatalogProducts(
  existingProductIds: ReadonlySet<string>,
): CatalogProduct[] {
  const defs: Array<{ key: SealedAddonProductKey; build: () => CatalogProduct }> = [
    {
      key: "aipify_storage",
      build: () =>
        addonCard({
          id: "aipify_storage",
          titleKey: "aipifyStorage",
          descriptionKey: "aipifyStorage",
          dependsOnProductKeys: ["kompis_web", "kompis_bedrift"],
          slice: {
            manifestKeyPrefix: "aipify_storage_",
            rows: STRIPE_LIVE_STORAGE_PRICE_MANIFEST_V2,
          },
        }),
    },
    {
      key: "faq_space_pack",
      build: () =>
        addonCard({
          id: "faq_space_pack",
          titleKey: "faqSpacePack",
          descriptionKey: "faqSpacePack",
          dependsOnProductKeys: ["kompis_web", "kompis_bedrift"],
          slice: {
            manifestKeyPrefix: "faq_space_pack_",
            rows: STRIPE_LIVE_SPACE_PACK_PRICE_MANIFEST_V2.filter((r) =>
              r.manifestKey.startsWith("faq_space_pack"),
            ),
          },
        }),
    },
    {
      key: "product_space_pack",
      build: () =>
        addonCard({
          id: "product_space_pack",
          titleKey: "productSpacePack",
          descriptionKey: "productSpacePack",
          dependsOnProductKeys: ["sales_partner"],
          slice: {
            manifestKeyPrefix: "product_space_pack_",
            rows: STRIPE_LIVE_SPACE_PACK_PRICE_MANIFEST_V2.filter((r) =>
              r.manifestKey.startsWith("product_space_pack"),
            ),
          },
        }),
    },
    {
      key: "kompis_web_extra_domain",
      build: () =>
        addonCard({
          id: "kompis_web_extra_domain",
          titleKey: "extraDomain",
          descriptionKey: "extraDomain",
          dependsOnProductKeys: ["kompis_web"],
          slice: sliceFromOwnerPrefix("buddy_web_extra_"),
        }),
    },
    {
      key: "kompis_bedrift_extra_employee",
      build: () =>
        addonCard({
          id: "kompis_bedrift_extra_employee",
          titleKey: "extraEmployee",
          descriptionKey: "extraEmployee",
          dependsOnProductKeys: ["kompis_bedrift"],
          slice: sliceFromOwnerPrefix("buddy_business_extra_employee_"),
        }),
    },
  ];

  const out: CatalogProduct[] = [];
  for (const def of defs) {
    if (addonAlreadyPresent(def.key, existingProductIds)) continue;
    out.push(def.build());
  }
  return out;
}