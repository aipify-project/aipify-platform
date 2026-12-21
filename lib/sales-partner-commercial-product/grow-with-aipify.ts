/**
 * Grow with Aipify — contextual cross-sell / adoption recommendations.
 * Uses existing catalog + entitlement reads only. Never invents prices,
 * Stripe IDs, or availability for unreleased products.
 */

import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { catalogHref } from "@/lib/app-portal/customer-catalog/presentation";
import { getCommerceActivationRow } from "@/lib/app-commerce/commerce-product-activation-policy";
import type { KompisProductAccessRead } from "@/lib/commercial-packages/portfolio-presentation";
import { CAPACITY_NEAR_PERCENT } from "./dashboard-tabs";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "./commercial-surfaces";

export type GrowAudience = "owner_admin" | "seller";

export type GrowRecommendationKind =
  | "complete_owned"
  | "capacity_upgrade"
  | "module_upgrade"
  | "sales_opportunity"
  | "training"
  | "coming_soon";

export type GrowRecommendationAction = "open" | "learn_more" | "upgrade" | "none";

export type GrowRecommendation = {
  id: string;
  kind: GrowRecommendationKind;
  /** Stable product key when tied to catalog — never a fabricated SKU. */
  productKey: string | null;
  /** Localized title key under salesPartnerCommercial.grow.items.* */
  titleKey: string;
  /** Localized benefit key under salesPartnerCommercial.grow.items.* */
  benefitKey: string;
  /** Optional transparent price/interval key — omit when unknown. */
  priceHintKey: string | null;
  href: string | null;
  action: GrowRecommendationAction;
  /** When true, show as planned/coming soon without a purchase CTA. */
  comingSoon: boolean;
};

export type GrowWithAipifyModel = {
  audience: GrowAudience;
  sloganKey: "slogan";
  titleKey: "titleOwner" | "titleSeller";
  leadKey: "leadOwner" | "leadSeller";
  emptyKey: "empty";
  recommendations: GrowRecommendation[];
};

const MAX_ITEMS = 4;

function capacityTone(
  used: number | null | undefined,
  max: number | null | undefined,
): "unknown" | "ok" | "near" | "full" {
  if (used == null || max == null || max <= 0) return "unknown";
  if (used >= max) return "full";
  if ((used / max) * 100 >= CAPACITY_NEAR_PERCENT) return "near";
  return "ok";
}

/**
 * Build compact Grow recommendations. Prioritize finishing owned modules,
 * then capacity, then eligible upgrades. Never advertise inactive products
 * as purchasable.
 */
export function buildGrowWithAipifyModel(input: {
  audience: GrowAudience;
  access: KompisProductAccessRead | null;
  /** Capacity already loaded for the commercial dashboard — preferred over access.capacity. */
  capacityUsed?: number | null;
  capacityMax?: number | null;
  /** Explicit feature flags for products that must not show a buy CTA yet. */
  bookingConnectAvailable?: boolean;
  designPackAvailable?: boolean;
  /** Seller product-link and signature claims stay closed until certification opens sales rights. */
  salesRightsOpen?: boolean;
}): GrowWithAipifyModel {
  const audience = input.audience;
  const access = input.access;
  const used =
    input.capacityUsed ?? access?.salesPartnerCapacity?.used ?? null;
  const max = input.capacityMax ?? access?.salesPartnerCapacity?.max ?? null;
  const tone = capacityTone(used, max);

  const items: GrowRecommendation[] = [];

  if (audience === "owner_admin") {
    // 1) Complete adoption of owned Sales Partner program surfaces.
    items.push({
      id: "complete_recruitment",
      kind: "complete_owned",
      productKey: "sales_partner",
      titleKey: "completeRecruitmentTitle",
      benefitKey: "completeRecruitmentBenefit",
      priceHintKey: null,
      href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/settings?tab=recruitment`,
      action: "open",
      comingSoon: false,
    });

    // 2) Capacity upgrade when near/full — explicit owner choice.
    if (tone === "near" || tone === "full") {
      items.push({
        id: "capacity_upgrade",
        kind: "capacity_upgrade",
        productKey: "sales_partner",
        titleKey: "capacityTitle",
        benefitKey: tone === "full" ? "capacityFullBenefit" : "capacityNearBenefit",
        priceHintKey: "capacityPriceHint",
        href: catalogHref({ product: "sales_partner" }),
        action: "upgrade",
        comingSoon: false,
      });
    }

    // 3) Kompis Web — open when owned; learn/buy only when known not licensed.
    if (access?.webKind === "known_plan" || access?.webKind === "unknown_plan") {
      items.push({
        id: "kompis_web_open",
        kind: "complete_owned",
        productKey: "kompis_web",
        titleKey: access.webPlan === "free" ? "kompisWebUpgradeTitle" : "kompisWebTitle",
        benefitKey: access.webPlan === "free" ? "kompisWebUpgradeBenefit" : "kompisWebBenefit",
        priceHintKey: access.webPlan === "free" ? "kompisWebUpgradePriceHint" : null,
        href: FOUNDATION_NAV_BINDINGS.kompisWebDashboard,
        action: "open",
        comingSoon: false,
      });
    } else if (access?.webKind === "no_module") {
      items.push({
        id: "kompis_web",
        kind: "module_upgrade",
        productKey: "kompis_web",
        titleKey: "kompisWebTitle",
        benefitKey: "kompisWebBenefit",
        priceHintKey: "kompisWebPriceHint",
        href: catalogHref({ product: "kompis_web" }),
        action: "learn_more",
        comingSoon: false,
      });
    }

    // 4) Kompis Bedrift — open when licensed; catalog when not.
    if (access?.bedrift === "licensed") {
      items.push({
        id: "kompis_bedrift_open",
        kind: "complete_owned",
        productKey: "kompis_bedrift",
        titleKey: "kompisBedriftTitle",
        benefitKey: "kompisBedriftBenefit",
        priceHintKey: null,
        href: FOUNDATION_NAV_BINDINGS.kompisBedriftDashboard,
        action: "open",
        comingSoon: false,
      });
    } else if (access?.bedrift === "not_licensed") {
      items.push({
        id: "kompis_bedrift",
        kind: "module_upgrade",
        productKey: "kompis_bedrift",
        titleKey: "kompisBedriftTitle",
        benefitKey: "kompisBedriftBenefit",
        priceHintKey: null,
        href: catalogHref({ product: "kompis_bedrift" }),
        action: "learn_more",
        comingSoon: false,
      });
    }

    // 5) Design Pack / Booking / Rental — gated by canonical activation policy (no parallel catalog).
    const designPack = getCommerceActivationRow("design_pack");
    const booking = getCommerceActivationRow("aipify_booking");
    const rental = getCommerceActivationRow("aipify_rental");
    const designOpen =
      input.designPackAvailable === true && designPack.presentInCatalog && designPack.mayOpenPurchase;
    const bookingOpen =
      input.bookingConnectAvailable === true && booking.presentInCatalog && booking.mayOpenPurchase;

    if (designPack.presentInCatalog) {
      items.push({
        id: designOpen ? "design_pack" : "design_pack_info",
        kind: designOpen ? "module_upgrade" : "coming_soon",
        productKey: "design_pack",
        titleKey: "designPackTitle",
        benefitKey: "designPackBenefit",
        priceHintKey: null,
        href: catalogHref({ product: "design_pack" }),
        action: "learn_more",
        comingSoon: !designOpen,
      });
    }

    if (booking.presentInCatalog) {
      items.push({
        id: bookingOpen ? "booking_connect" : "booking_info",
        kind: bookingOpen ? "module_upgrade" : "coming_soon",
        productKey: "aipify_booking",
        titleKey: "bookingTitle",
        benefitKey: bookingOpen ? "bookingBenefit" : "bookingComingSoonBenefit",
        priceHintKey: null,
        href: catalogHref({ product: "aipify_booking" }),
        action: "learn_more",
        comingSoon: !bookingOpen,
      });
    }

    if (rental.presentInCatalog) {
      items.push({
        id: "rental_info",
        kind: "coming_soon",
        productKey: "aipify_rental",
        titleKey: "rentalTitle",
        benefitKey: "rentalComingSoonBenefit",
        priceHintKey: null,
        href: catalogHref({ product: "aipify_rental" }),
        action: "learn_more",
        comingSoon: !rental.mayOpenPurchase,
      });
    }

    items.push({
      id: "storage_addon",
      kind: "module_upgrade",
      productKey: "aipify_storage",
      titleKey: "storageTitle",
      benefitKey: "storageBenefit",
      priceHintKey: "storagePriceHint",
      href: catalogHref({ product: "aipify_storage" }),
      action: "learn_more",
      comingSoon: true,
    });
  } else {
    // Seller: sales opportunities + training — never unauthorized org purchasing.
    if (input.salesRightsOpen !== false) {
      items.push({
        id: "seller_products",
        kind: "sales_opportunity",
        productKey: null,
        titleKey: "sellerProductsTitle",
        benefitKey: "sellerProductsBenefit",
        priceHintKey: null,
        href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/my-products`,
        action: "open",
        comingSoon: false,
      });
    }
    items.push({
      id: "seller_materials",
      kind: "sales_opportunity",
      productKey: null,
      titleKey: "sellerMaterialsTitle",
      benefitKey: "sellerMaterialsBenefit",
      priceHintKey: null,
      href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/marketing?tab=materials`,
      action: "open",
      comingSoon: false,
    });
    items.push({
      id: "seller_academy",
      kind: "training",
      productKey: null,
      titleKey: "sellerAcademyTitle",
      benefitKey: "sellerAcademyBenefit",
      priceHintKey: null,
      href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/academy`,
      action: "open",
      comingSoon: false,
    });
  }

  // Prioritize: complete_owned → capacity → module → sales/training → coming_soon
  const rank: Record<GrowRecommendationKind, number> = {
    complete_owned: 0,
    capacity_upgrade: 1,
    module_upgrade: 2,
    sales_opportunity: 3,
    training: 4,
    coming_soon: 5,
  };
  items.sort((a, b) => rank[a.kind] - rank[b.kind]);

  let recommendations = items.slice(0, MAX_ITEMS);

  // Soft coming-soon only when the list would otherwise be thin (owner path).
  if (
    audience === "owner_admin" &&
    recommendations.length < 3 &&
    input.designPackAvailable !== true &&
    !recommendations.some((r) => r.productKey === "design_pack")
  ) {
    recommendations = [
      ...recommendations,
      {
        id: "design_pack_soon",
        kind: "coming_soon" as const,
        productKey: "design_pack",
        titleKey: "designPackTitle",
        benefitKey: "designPackComingSoonBenefit",
        priceHintKey: null,
        href: null,
        action: "none" as const,
        comingSoon: true,
      },
    ].slice(0, MAX_ITEMS);
  }

  return {
    audience,
    sloganKey: "slogan",
    titleKey: audience === "owner_admin" ? "titleOwner" : "titleSeller",
    leadKey: audience === "owner_admin" ? "leadOwner" : "leadSeller",
    emptyKey: "empty",
    recommendations,
  };
}
