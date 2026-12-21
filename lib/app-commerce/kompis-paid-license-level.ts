/**
 * Resolve Kompis Web / Kompis Bedrift paid plan from verified checkout metadata.
 * Extra-domain and extra-employee add-ons stay closed. No prices are invented.
 */

export type KompisPaidProductKey = "kompis_web" | "kompis_bedrift";
export type KompisWebPaidPlan = "standard" | "pro";
export type KompisBedriftPaidVariant =
  | "starter"
  | "professional"
  | "business"
  | "enterprise";
export type KompisPaidInterval = "month" | "year";

export type KompisPaidLicenseResolution =
  | {
      productKey: "kompis_web";
      plan: KompisWebPaidPlan;
      interval: KompisPaidInterval;
    }
  | {
      productKey: "kompis_bedrift";
      variant: KompisBedriftPaidVariant;
      interval: KompisPaidInterval;
    };

const WEB_PLANS = new Set<KompisWebPaidPlan>(["standard", "pro"]);
const BEDRIFT_VARIANTS = new Set<KompisBedriftPaidVariant>([
  "starter",
  "professional",
  "business",
  "enterprise",
]);

const WEB_OFFER_RE =
  /^(?:kompis_web_|website_kompis_)?(standard|pro)_(month|year)_nok$/i;
const BEDRIFT_OFFER_RE =
  /^(?:kompis_bedrift_)?(starter|professional|business|enterprise)_(month|year)_nok$/i;

function normalizeProductKey(raw: string): KompisPaidProductKey | null {
  const key = raw.trim().toLowerCase();
  if (key === "kompis_web" || key === "website_kompis") return "kompis_web";
  if (key === "kompis_bedrift") return "kompis_bedrift";
  return null;
}

function normalizeInterval(raw: string): KompisPaidInterval | null {
  const value = raw.trim().toLowerCase();
  if (value === "month" || value === "monthly") return "month";
  if (value === "year" || value === "annual" || value === "yearly") return "year";
  return null;
}

function stripProductPrefix(raw: string, productKey: KompisPaidProductKey): string {
  const value = raw.trim().toLowerCase();
  if (productKey === "kompis_web") {
    return value.replace(/^(kompis_web_|website_kompis_)/, "");
  }
  return value.replace(/^kompis_bedrift_/, "");
}

export function resolveKompisPaidLicense(
  meta: Record<string, unknown> | null | undefined,
): KompisPaidLicenseResolution | null {
  if (!meta) return null;
  const productRaw =
    (typeof meta.product_key === "string" && meta.product_key) ||
    (typeof meta.plan_key === "string" && meta.plan_key) ||
    (typeof meta.csp_product_key === "string" && meta.csp_product_key) ||
    "";
  const productKey = normalizeProductKey(productRaw);
  if (!productKey) return null;

  const offer =
    (typeof meta.commerce_offer_id === "string" && meta.commerce_offer_id) ||
    (typeof meta.offer_id === "string" && meta.offer_id) ||
    "";
  const explicit =
    (typeof meta.variant_key === "string" && meta.variant_key) ||
    (typeof meta.license_level_key === "string" && meta.license_level_key) ||
    "";
  const intervalMeta =
    (typeof meta.billing_interval === "string" && meta.billing_interval) ||
    (typeof meta.csp_billing_interval === "string" && meta.csp_billing_interval) ||
    "";

  if (productKey === "kompis_web") {
    const offerMatch = offer.match(WEB_OFFER_RE);
    const planRaw = offerMatch?.[1] ?? stripProductPrefix(explicit, "kompis_web");
    const interval =
      (offerMatch?.[2] ? normalizeInterval(offerMatch[2]) : null) ??
      normalizeInterval(intervalMeta);
    if (!WEB_PLANS.has(planRaw as KompisWebPaidPlan) || !interval) return null;
    return { productKey, plan: planRaw as KompisWebPaidPlan, interval };
  }

  const offerMatch = offer.match(BEDRIFT_OFFER_RE);
  const variantRaw =
    offerMatch?.[1] ?? stripProductPrefix(explicit, "kompis_bedrift");
  const interval =
    (offerMatch?.[2] ? normalizeInterval(offerMatch[2]) : null) ??
    normalizeInterval(intervalMeta);
  if (!BEDRIFT_VARIANTS.has(variantRaw as KompisBedriftPaidVariant) || !interval) {
    return null;
  }
  return {
    productKey,
    variant: variantRaw as KompisBedriftPaidVariant,
    interval,
  };
}

export function kompisPaidThroughAt(
  interval: KompisPaidInterval,
  from: Date = new Date(),
): string {
  const next = new Date(from.getTime());
  if (interval === "year") {
    next.setUTCFullYear(next.getUTCFullYear() + 1);
  } else {
    next.setUTCMonth(next.getUTCMonth() + 1);
  }
  return next.toISOString();
}
