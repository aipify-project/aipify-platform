import type { CustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import type { CatalogProduct } from "@/lib/app-portal/customer-catalog/model";

/**
 * Known-family English packaging titles Core may still publish for non-EN locales
 * (e.g. "Sales Partner Starter", "Buddy Web"). Prefer approved locale labels instead.
 */
const ENGLISH_FAMILY_TITLE_LEAK =
  /^(Buddy Web|Buddy Business|Kompis Web|Kompis Bedrift|Sales Partner|Design Pack)(\s+(Starter|Growth|Professional|Business|Enterprise))?$/i;

function localizedTitleForKey(
  titleKey: CatalogProduct["titleKey"],
  labels: CustomerCatalogLabels,
): string | null {
  if (titleKey === "kompisWeb") return labels.kompisWebTitle;
  if (titleKey === "kompisBedrift") return labels.kompisBedriftTitle;
  if (titleKey === "salesPartner") return labels.salesPartnerTitle;
  if (titleKey === "designPack") return labels.designPackTitle;
  return null;
}

/** Prefer locale labels for known families when Core ships English packaging titles. */
export function resolveCatalogProductTitle(
  product: CatalogProduct,
  labels: CustomerCatalogLabels,
): string {
  const localized = localizedTitleForKey(product.titleKey, labels);
  const published = product.title?.trim() ?? "";
  if (localized) {
    if (!published || ENGLISH_FAMILY_TITLE_LEAK.test(published)) return localized;
    return published;
  }
  if (published) return published;
  return labels.otherCategory;
}

/** Map dependency product keys to localized store titles — never show raw kompis_web. */
export function resolveDependencyProductLabel(
  productKey: string,
  labels: CustomerCatalogLabels,
): string {
  const key = productKey.trim().toLowerCase();
  if (key === "kompis_web" || key === "website_kompis") return labels.kompisWebTitle;
  if (key === "kompis_bedrift") return labels.kompisBedriftTitle;
  if (key === "sales_partner") return labels.salesPartnerTitle;
  if (key === "design_pack") return labels.designPackTitle;
  return productKey;
}
