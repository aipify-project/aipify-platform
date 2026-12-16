import type { CustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import type { CatalogProduct } from "@/lib/app-portal/customer-catalog/model";

/**
 * Known-family English packaging titles Core may still publish for non-EN locales
 * (e.g. "Sales Partner Starter", "Buddy Web"). Prefer approved locale labels instead.
 */
const ENGLISH_FAMILY_TITLE_LEAK =
  /^(Buddy Web|Buddy Business|Kompis Web|Kompis Bedrift|Sales Partner|Design Pack)(\s+(Starter|Growth|Professional|Business|Enterprise))?$/i;

/**
 * Heuristic for Core packaging that is clearly English while the UI locale is not.
 * Avoid single shared tokens like "for" (also Norwegian) — require stronger EN signal.
 */
function looksLikeEnglish(text: string): boolean {
  const value = text.trim();
  if (!value) return false;
  if (!/[A-Za-z]/.test(value)) return false;
  const strong =
    /\b(the|your|with|from|build|own|seller|sellers|network|website|store|helps|visitors|clear|answers|monthly|subscription|functionality|registration|statistics|commission|settlement|sales links)\b/i;
  if (strong.test(value)) return true;
  // Shared tokens like "for"/"and" alone are not enough (also NO/DA/SV).
  const weakHits = value.match(/\b(and|for)\b/gi) ?? [];
  return (
    weakHits.length >= 2 &&
    /\b(build|seller|website|store|network|registration|statistics)\b/i.test(value)
  );
}

function localizedTitleForKey(
  titleKey: CatalogProduct["titleKey"],
  labels: CustomerCatalogLabels,
): string | null {
  if (titleKey === "kompisWeb") return labels.kompisWebTitle;
  if (titleKey === "kompisBedrift") return labels.kompisBedriftTitle;
  if (titleKey === "salesPartner") return labels.salesPartnerTitle;
  if (titleKey === "designPack") return labels.designPackTitle;
  if (titleKey === "aipifyBooking") return labels.aipifyBookingTitle;
  if (titleKey === "aipifyRental") return labels.aipifyRentalTitle;
  if (titleKey === "aipifyStorage") return labels.aipifyStorageTitle;
  if (titleKey === "faqSpacePack") return labels.faqSpacePackTitle;
  if (titleKey === "productSpacePack") return labels.productSpacePackTitle;
  if (titleKey === "extraDomain") return labels.extraDomainTitle;
  if (titleKey === "extraEmployee") return labels.extraEmployeeTitle;
  return null;
}

function localizedFamilyDescription(
  product: CatalogProduct,
  labels: CustomerCatalogLabels,
): string | null {
  if (product.descriptionKey === "kompisWeb") return labels.kompisWebDescription;
  if (product.descriptionKey === "kompisBedrift") return labels.kompisBedriftDescription;
  if (product.descriptionKey === "salesPartner") return labels.salesPartnerDescription;
  if (product.descriptionKey === "designPack") return labels.designPackDescription;
  if (product.descriptionKey === "aipifyBooking") return labels.aipifyBookingDescription;
  if (product.descriptionKey === "aipifyRental") return labels.aipifyRentalDescription;
  if (product.descriptionKey === "aipifyStorage") return labels.aipifyStorageDescription;
  if (product.descriptionKey === "faqSpacePack") return labels.faqSpacePackDescription;
  if (product.descriptionKey === "productSpacePack") return labels.productSpacePackDescription;
  if (product.descriptionKey === "extraDomain") return labels.extraDomainDescription;
  if (product.descriptionKey === "extraEmployee") return labels.extraEmployeeDescription;
  return null;
}

function localizedFamilyBenefits(
  product: CatalogProduct,
  labels: CustomerCatalogLabels,
): string[] {
  if (product.titleKey === "kompisWeb") return labels.kompisWebBenefits;
  if (product.titleKey === "kompisBedrift") return labels.kompisBedriftBenefits;
  if (product.titleKey === "salesPartner") return labels.salesPartnerBenefits;
  if (product.titleKey === "designPack") return labels.designPackBenefits;
  if (product.titleKey === "aipifyBooking") return labels.aipifyBookingBenefits;
  if (product.titleKey === "aipifyRental") return labels.aipifyRentalBenefits;
  if (product.titleKey === "aipifyStorage") return labels.aipifyStorageBenefits;
  if (product.titleKey === "faqSpacePack") return labels.faqSpacePackBenefits;
  if (product.titleKey === "productSpacePack") return labels.productSpacePackBenefits;
  if (product.titleKey === "extraDomain") return labels.extraDomainBenefits;
  if (product.titleKey === "extraEmployee") return labels.extraEmployeeBenefits;
  return [];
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
  if (key === "aipify_booking") return labels.aipifyBookingTitle;
  if (key === "aipify_rental") return labels.aipifyRentalTitle;
  return productKey;
}

/**
 * Description for card/modal. Prefer locale dictionary when UI locale is not English
 * and Core only supplied English packaging (PINFO03).
 */
export function resolveCatalogProductDescription(
  product: CatalogProduct,
  labels: CustomerCatalogLabels,
  locale: string = "en",
): string | null {
  const localized = localizedFamilyDescription(product, labels);
  const core = product.description?.trim() || null;
  const uiLocale = (locale || "en").toLowerCase().split("-")[0] ?? "en";

  // Prefer approved locale seed when Core still ships one-line stubs.
  if (localized && (!core || core.length < 160 || !/\n\n/.test(core))) {
    if (uiLocale !== "en" && looksLikeEnglish(core ?? "")) return localized;
    if (!core || core.length < (localized.length * 0.55)) return localized;
  }

  if (uiLocale !== "en" && localized) {
    if (!core || looksLikeEnglish(core)) return localized;
    return core;
  }

  if (core) return core;
  return localized;
}

/**
 * Benefits for card/modal. Prefer locale benefits when Core features are missing
 * or English packaging while UI locale is not English.
 */
export function resolveCatalogProductBenefits(
  product: CatalogProduct,
  labels: CustomerCatalogLabels,
  locale: string = "en",
): string[] {
  const uiLocale = (locale || "en").toLowerCase().split("-")[0] ?? "en";
  const familyBenefits = localizedFamilyBenefits(product, labels);
  const coreFeatures = product.features.filter((item) => item.trim().length > 0);

  // Prefer approved locale package features when Core still ships short 3-line stubs.
  // Never invent features — locale lists are editorial seeds from approved masters.
  if (familyBenefits.length >= 6 && coreFeatures.length > 0 && coreFeatures.length < 6) {
    return familyBenefits;
  }

  if (uiLocale !== "en" && familyBenefits.length > 0) {
    const coreLooksEnglish =
      coreFeatures.length === 0 ||
      coreFeatures.some((item) => looksLikeEnglish(item));
    if (coreLooksEnglish) return familyBenefits;
  }

  if (coreFeatures.length > 0) return coreFeatures;
  return familyBenefits;
}
