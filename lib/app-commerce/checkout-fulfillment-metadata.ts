/**
 * Stamp verified variant identity onto Stripe checkout metadata.
 * Payment fulfillment reads this after a signed webhook. No prices are invented.
 */

const SALES_PARTNER_OFFER_RE =
  /^sales_partner_commercial_(starter|business|professional|enterprise)_(month|year)_nok$/i;
const KOMPIS_WEB_OFFER_RE =
  /^(?:kompis_web_|website_kompis_)?(standard|pro)_(month|year)_nok$/i;
const KOMPIS_BEDRIFT_OFFER_RE =
  /^(?:kompis_bedrift_)?(starter|professional|business|enterprise)_(month|year)_nok$/i;

const SALES_PARTNER_LEVELS = new Set(["starter", "business", "professional", "enterprise"]);
const KOMPIS_WEB_PLANS = new Set(["standard", "pro"]);
const KOMPIS_BEDRIFT_VARIANTS = new Set(["starter", "professional", "business", "enterprise"]);

function normalize(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function familyForProductKey(productKey: string): "kompis_web" | "kompis_bedrift" | "sales_partner" | null {
  const key = normalize(productKey);
  if (key === "kompis_web" || key === "website_kompis") return "kompis_web";
  if (key === "kompis_bedrift") return "kompis_bedrift";
  if (
    key === "sales_partner" ||
    key === "sales_partner_commercial" ||
    key === "aipify_sales_partner"
  ) {
    return "sales_partner";
  }
  return null;
}

function stripPrefix(raw: string, family: "kompis_web" | "kompis_bedrift" | "sales_partner"): string {
  if (family === "kompis_web") return raw.replace(/^(kompis_web_|website_kompis_)/, "");
  if (family === "kompis_bedrift") return raw.replace(/^kompis_bedrift_/, "");
  return raw.replace(/^sales_partner_commercial_/, "").replace(/_(month|year)_nok$/, "");
}

function allowedVariant(
  family: "kompis_web" | "kompis_bedrift" | "sales_partner",
  variant: string,
): boolean {
  if (family === "sales_partner") return SALES_PARTNER_LEVELS.has(variant);
  if (family === "kompis_web") return KOMPIS_WEB_PLANS.has(variant);
  return KOMPIS_BEDRIFT_VARIANTS.has(variant);
}

export function resolveCheckoutFulfillmentVariant(input: {
  productKey: string;
  offerId: string;
  variantKey?: string | null;
}): string | null {
  const family = familyForProductKey(input.productKey);
  if (!family) return null;

  const offerId = normalize(input.offerId);
  if (family === "sales_partner") {
    const offerMatch = offerId.match(SALES_PARTNER_OFFER_RE);
    if (offerMatch?.[1] && allowedVariant(family, offerMatch[1].toLowerCase())) {
      return offerMatch[1].toLowerCase();
    }
  } else if (family === "kompis_web") {
    const offerMatch = offerId.match(KOMPIS_WEB_OFFER_RE);
    if (offerMatch?.[1] && allowedVariant(family, offerMatch[1].toLowerCase())) {
      return offerMatch[1].toLowerCase();
    }
  } else {
    const offerMatch = offerId.match(KOMPIS_BEDRIFT_OFFER_RE);
    if (offerMatch?.[1] && allowedVariant(family, offerMatch[1].toLowerCase())) {
      return offerMatch[1].toLowerCase();
    }
  }

  const explicit = stripPrefix(normalize(input.variantKey), family);
  if (explicit && allowedVariant(family, explicit)) return explicit;
  return null;
}

export function buildCheckoutFulfillmentMetadata(input: {
  productKey: string;
  offerId: string;
  variantKey?: string | null;
}): Record<string, string> {
  const variant = resolveCheckoutFulfillmentVariant(input);
  if (!variant) return {};
  const family = familyForProductKey(input.productKey);
  return {
    variant_key: variant,
    ...(family === "sales_partner" ? { license_level_key: variant } : {}),
  };
}
