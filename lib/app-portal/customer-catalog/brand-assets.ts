/**
 * Verified brand / product hero assets for the APP product store.
 * Prefer Core-published product images; fall back to approved local brand files.
 */

/** Contained Aipify wordmark on soft branded card hero when product media is missing. */
export const APP_STORE_BRAND_LOGO_SRC =
  "/website-kompis/design-v1/brand/aipify-logo-dark.svg" as const;

export const APP_STORE_KNOWN_PRODUCT_HEROES: Record<string, string> = {
  website_kompis: "/brand/kompis-web-product-visual.png",
  kompis_web: "/brand/kompis-web-product-visual.png",
  "kompis-web": "/brand/kompis-web-product-visual.png",
  kompis_bedrift: "/brand/kompis-bedrift-product-visual.png",
  "kompis-bedrift": "/brand/kompis-bedrift-product-visual.png",
  sales_partner: "/brand/sales-partner-product-visual.png",
  "sales-partner": "/brand/sales-partner-product-visual.png",
  sales_partner_commercial: "/brand/sales-partner-product-visual.png",
  design_pack: "/brand/design-pack-product-visual.png",
  "design-pack": "/brand/design-pack-product-visual.png",
  aipify_design_pack: "/brand/design-pack-product-visual.png",
  aipify_booking: "/brand/aipify-booking-product-visual.svg",
  aipify_rental: "/brand/aipify-rental-product-visual.svg",
  aipify_storage: "/brand/aipify-storage-product-visual.svg",
  faq_space_pack: "/brand/faq-space-pack-product-visual.svg",
  product_space_pack: "/brand/product-space-pack-product-visual.svg",
  kompis_web_extra_domain: "/brand/extra-domain-product-visual.svg",
  extra_domain: "/brand/extra-domain-product-visual.svg",
  kompis_bedrift_extra_employee: "/brand/extra-employee-product-visual.svg",
  extra_employee: "/brand/extra-employee-product-visual.svg",
};

export function resolveAppStoreHeroSrc(input: {
  productId: string;
  imagePath: string | null | undefined;
}): string | null {
  const path = typeof input.imagePath === "string" ? input.imagePath.trim() : "";
  if (path.startsWith("/brand/") && !path.includes("..")) return path;
  if (path.startsWith("/website-kompis/") && !path.includes("..")) return path;
  return Object.hasOwn(APP_STORE_KNOWN_PRODUCT_HEROES, input.productId)
    ? APP_STORE_KNOWN_PRODUCT_HEROES[input.productId] : null;
}
