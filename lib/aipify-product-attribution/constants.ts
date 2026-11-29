/**
 * Global "Product of Aipify" attribution contract.
 * Tenants may brand email/portal chrome; they cannot remove this vendor mark.
 */

export const AIPIFY_PRODUCT_ATTRIBUTION_DESTINATION = "https://aipify.ai/" as const;

export const AIPIFY_PRODUCT_ATTRIBUTION_LABEL = "Product of Aipify" as const;

export const AIPIFY_PRODUCT_ATTRIBUTION_UTM = {
  source: "aipify_product",
  medium: "email",
  campaign: "product_of_aipify",
} as const;

/** Allowlisted product/module keys for utm_content / placement taxonomy. */
export const AIPIFY_PRODUCT_ATTRIBUTION_MODULES = [
  "sales_partner",
  "certified_sales_partner",
  "kompis_web",
  "kompis_bedrift",
  "app",
  "platform",
  "partners",
  "system_email",
] as const;

export type AipifyProductAttributionModule =
  (typeof AIPIFY_PRODUCT_ATTRIBUTION_MODULES)[number];

export const AIPIFY_PRODUCT_ATTRIBUTION_CHANNELS = [
  "email",
  "portal",
  "app",
  "web",
  "plain_text",
] as const;

export type AipifyProductAttributionChannel =
  (typeof AIPIFY_PRODUCT_ATTRIBUTION_CHANNELS)[number];

export const AIPIFY_PRODUCT_ATTRIBUTION_PLACEMENTS = [
  "footer",
  "email_footer",
  "plain_text_footer",
  "shell_footer",
] as const;

export type AipifyProductAttributionPlacement =
  (typeof AIPIFY_PRODUCT_ATTRIBUTION_PLACEMENTS)[number];

/** Compile-time: click analytics persistence stays fail-closed until separate YES. */
export const AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED = false;
