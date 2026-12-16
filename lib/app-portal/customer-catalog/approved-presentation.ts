import type { UnifiedCatalogProduct } from "@/lib/product-catalog/types";
import { formatVariantQuotaLabel } from "@/lib/product-catalog/variants";
import type { CatalogProduct } from "./model";
import { offerMatchesVariantKey } from "./match-offer-variant";
import {
  attachSealedFamilyDisplayMatrix,
  commerceFamilyForCatalogId,
} from "./sealed-family-display";

const canonicalProductKeys: Readonly<Record<string, string>> = {
  website_kompis: "kompis_web",
  sales_partner: "sales_partner_commercial",
};

/** Join only explicit catalog product/variant identities. Editorial prices never become store offers. */
export function applyApprovedStorePresentation(
  product: CatalogProduct,
  catalog: UnifiedCatalogProduct[],
  locale: string,
): CatalogProduct {
  const canonicalKey = Object.hasOwn(canonicalProductKeys, product.id) ? canonicalProductKeys[product.id] : product.id;
  const source = catalog.find((entry) =>
    entry.productKey === canonicalKey && entry.app.source === "core" && entry.app.visibleInStore);
  if (!source) {
    const family = commerceFamilyForCatalogId(product.id);
    return family ? attachSealedFamilyDisplayMatrix(product, family) : product;
  }

  const approvedMedia = source.contentSource === "core" && source.heroImagePath
    ? { src: source.heroImagePath, alt: source.title }
    : product.approvedMedia;

  const withCoreCopy: CatalogProduct = {
    ...product,
    title: source.contentSource === "core" ? source.title : product.title,
    description: source.contentSource === "core" ? source.description : product.description,
    features: source.contentSource === "core" && source.benefits?.length ? source.benefits : product.features,
    approvedMedia,
    // Core variants may be sparse — sealed matrix below is display authority for plan rows.
    plans: source.variants.flatMap((variant) => {
      const label = variant.customerLabel.trim();
      // Reject raw technical codes / i18n keys as customer-facing plan names.
      if (!variant.active || !label || /^(customerApp\.|[a-z]+_[a-z0-9_]+$)/.test(label)) return [];
      const prices = product.prices
        .filter((price) => offerMatchesVariantKey(price, variant.variantKey))
        .map((price) => ({
          amount: price.amount,
          currency: price.currency,
          interval: price.interval,
          tax: price.tax ?? "unknown" as const,
        }));
      return [{
        id: variant.variantKey,
        label,
        quota: variant.quotaValue == null ? null : formatVariantQuotaLabel(variant, locale),
        quotaKind: variant.quotaKind,
        annualRenewsQuotaMonthly: variant.annualRenewsQuotaMonthly,
        prices,
      }];
    }),
  };

  const family = commerceFamilyForCatalogId(withCoreCopy.id);
  return family ? attachSealedFamilyDisplayMatrix(withCoreCopy, family) : withCoreCopy;
}
