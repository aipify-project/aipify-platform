/**
 * Localized Product Center display labels for commerce product_key values.
 * Presentation only — does not invent catalog rows.
 */

const PRODUCT_LABEL_KEYS: Record<string, string> = {
  sales_partner_commercial: "platform.billingSales.products.salesPartnerCommercial",
};

export function commerceProductLabelKey(productKey: string | null | undefined): string | null {
  if (!productKey) return null;
  return PRODUCT_LABEL_KEYS[productKey.trim()] ?? null;
}

/** Fallback English business label when i18n key is unavailable at the call site. */
export function commerceProductFallbackLabel(productKey: string | null | undefined): string | null {
  if (!productKey) return null;
  switch (productKey.trim()) {
    case "sales_partner_commercial":
      return "Sales Partner";
    default:
      return null;
  }
}
