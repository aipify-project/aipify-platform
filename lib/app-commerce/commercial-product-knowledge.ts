/**
 * Authoritative commercial product knowledge for Product Center, seller materials,
 * and Kompis retrieval (Agent 2 knowledge interfaces).
 *
 * Sources only:
 *  - Approved locale product copy (customerCatalog / growthPartners)
 *  - Sealed LIVE owner price manifest (capacities + amounts — never invent)
 *  - Commerce activation policy (availability)
 *
 * Never invents features, prices, or purchasability.
 */

import {
  STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1,
  type StripeLiveOwnerManifestRow,
} from "./stripe-live-owner-price-manifest-v1";
import {
  STRIPE_LIVE_BOOKING_PRICE_MANIFEST_V1,
  STRIPE_LIVE_RENTAL_PRICE_MANIFEST_V1,
} from "./stripe-live-booking-rental-manifest-v1";
import {
  getCommerceActivationRow,
  type CommerceProductFamily,
} from "./commerce-product-activation-policy";
import { listPublishedSalesCopy, listPublishedSalesMaterials } from "@/lib/certified-sales-partner/sales-materials-catalog";

export type CommercialProductKnowledgeLocale =
  | "en"
  | "no"
  | "sv"
  | "da"
  | "pl"
  | "uk"
  | "es";

export type CommercialPlanKnowledge = {
  manifestKey: string;
  displayProduct: string;
  capacityLabel: string;
  interval: "month" | "year" | "one_time";
  currency: "NOK";
  /** Minor units from sealed LIVE manifest — never invented. */
  unitAmountMinor: number;
  stripePriceId: string | null;
};

export type CommercialProductKnowledge = {
  family: CommerceProductFamily;
  productKey: string;
  mayOpenPurchase: boolean;
  activation: string;
  ownerYesRequired: string | null;
  plans: CommercialPlanKnowledge[];
  /** Approved short sales copy ids available for locale (seller materials). */
  approvedSalesCopyCount: number;
  /** Published material asset count for product (images/logos/pdf when registered). */
  publishedMaterialCount: number;
};

function familyToProductKey(family: CommerceProductFamily): string {
  if (family === "aipify_booking") return "aipify_booking";
  if (family === "aipify_rental") return "aipify_rental";
  return family;
}

function plansForFamily(family: CommerceProductFamily): CommercialPlanKnowledge[] {
  if (family === "aipify_booking" || family === "aipify_rental") {
    const source =
      family === "aipify_booking"
        ? STRIPE_LIVE_BOOKING_PRICE_MANIFEST_V1
        : STRIPE_LIVE_RENTAL_PRICE_MANIFEST_V1;
    return source.map((r) => ({
      manifestKey: r.manifestKey,
      displayProduct: r.displayProduct,
      capacityLabel: r.capacityLabel,
      interval: r.interval,
      currency: "NOK" as const,
      unitAmountMinor: r.unitAmountMinor,
      stripePriceId: r.stripePriceId,
    }));
  }

  const match = (r: StripeLiveOwnerManifestRow): boolean => {
    // Family packages only — never fold seat/domain add-ons into base plan matrices
    // (e.g. buddy_business_extra_employee @ 199 must not become Bedrift “Fra”).
    if (family === "sales_partner") return r.manifestKey.startsWith("sales_partner_");
    if (family === "kompis_web") {
      return (
        r.manifestKey.startsWith("buddy_web_") &&
        !r.manifestKey.includes("_extra_")
      );
    }
    if (family === "kompis_bedrift") {
      return (
        r.manifestKey.startsWith("buddy_business_") &&
        !r.manifestKey.includes("_extra_")
      );
    }
    if (family === "design_pack") return r.manifestKey.startsWith("design_pack");
    return false;
  };

  return STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1.filter(match).map((r) => ({
    manifestKey: r.manifestKey,
    displayProduct: r.displayProduct,
    capacityLabel: r.capacityLabel,
    interval: r.interval,
    currency: r.currency,
    unitAmountMinor: r.unitAmountMinor,
    stripePriceId: r.stripePriceId,
  }));
}

export function getCommercialProductKnowledge(
  family: CommerceProductFamily,
  locale: string = "en",
): CommercialProductKnowledge {
  const activation = getCommerceActivationRow(family);
  const productKey = familyToProductKey(family);
  const copy = listPublishedSalesCopy({ productKey, locale });
  const materials = listPublishedSalesMaterials({ productKey, locale });
  return {
    family,
    productKey,
    mayOpenPurchase: activation.mayOpenPurchase,
    activation: activation.activation,
    ownerYesRequired: activation.ownerYesRequired,
    plans: plansForFamily(family),
    approvedSalesCopyCount: copy.length,
    publishedMaterialCount: materials.length,
  };
}

export function listCommercialProductKnowledge(
  locale: string = "en",
): CommercialProductKnowledge[] {
  return (
    [
      "kompis_web",
      "kompis_bedrift",
      "sales_partner",
      "design_pack",
      "aipify_booking",
      "aipify_rental",
    ] as const
  ).map((family) => getCommercialProductKnowledge(family, locale));
}

/** Format NOK major for display from sealed minor units — never invents. */
export function formatManifestNokMajor(unitAmountMinor: number, locale: string): string {
  const major = unitAmountMinor / 100;
  try {
    return new Intl.NumberFormat(locale === "en" ? "en-GB" : locale, {
      style: "currency",
      currency: "NOK",
      maximumFractionDigits: 0,
    }).format(major);
  } catch {
    return `${major} NOK`;
  }
}

/**
 * Compact Kompis-facing plan comparison from sealed manifest only.
 * Returns null when no sealed plans exist for the family.
 */
export function buildCommercialPlanComparisonAnswer(
  family: CommerceProductFamily,
  locale: string,
): { answer: string; sourceId: string; confidence: "high" | "moderate" } | null {
  const knowledge = getCommercialProductKnowledge(family, locale);
  if (knowledge.plans.length === 0) return null;

  const isNo = locale === "no" || locale === "nb";
  const isSv = locale === "sv";
  const isDa = locale === "da";
  const title =
    family === "sales_partner"
      ? "Sales Partner"
      : family === "kompis_bedrift"
        ? isNo || isSv || isDa
          ? "Kompis Bedrift"
          : "Buddy Business"
        : family === "kompis_web"
          ? isNo || isSv || isDa
            ? "Kompis Web"
            : "Buddy Web"
          : family === "design_pack"
            ? "Design Pack"
            : family;

  const purchaseNote = knowledge.mayOpenPurchase
    ? isNo
      ? "Kasse er fail-closed til eier YES for checkout og autorisert organisasjon."
      : "Checkout stays fail-closed until owner YES for checkout flags and authorized organization."
    : isNo
      ? `Kjøp er ikke åpnet ennå${knowledge.ownerYesRequired ? ` (${knowledge.ownerYesRequired})` : ""}.`
      : `Purchase is not open yet${knowledge.ownerYesRequired ? ` (${knowledge.ownerYesRequired})` : ""}.`;

  const lines = knowledge.plans.map((p) => {
    const price = formatManifestNokMajor(p.unitAmountMinor, locale);
    const interval =
      p.interval === "month"
        ? isNo
          ? "/mnd"
          : isSv
            ? "/mån"
            : isDa
              ? "/md."
              : "/month"
        : p.interval === "year"
          ? isNo || isSv || isDa
            ? "/år"
            : "/year"
          : isNo
            ? " engangs"
            : " one-time";
    return `• ${p.displayProduct} (${p.capacityLabel}): ${price}${interval}`;
  });

  const answer = isNo
    ? `${title} — planer fra verifisert LIVE-prisregister:\n${lines.join("\n")}\n${purchaseNote}`
    : isSv
      ? `${title} — planer från verifierat LIVE-prisregister:\n${lines.join("\n")}\n${purchaseNote}`
      : isDa
        ? `${title} — planer fra verificeret LIVE-prisregister:\n${lines.join("\n")}\n${purchaseNote}`
        : `${title} — plans from the verified LIVE price register:\n${lines.join("\n")}\n${purchaseNote}`;

  return {
    answer,
    sourceId: `commercial-product-knowledge:${family}`,
    confidence: "high",
  };
}
