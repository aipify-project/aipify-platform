/**
 * Agent 2 shared product card states — Agent 1 ownership.
 * UI may render these states; Core channel + entitlement remain authoritative.
 * Registry fallback never implies published or purchasable.
 */

import type { DesignPackEntitlement } from "@/lib/kompis-design-pack/product";
import { resolveDesignPackEntitlement } from "@/lib/kompis-design-pack/product";
import { resolveAppCheckoutCta, type CatalogCheckoutCta } from "./checkout-readiness";
import type { UnifiedCatalogProduct } from "./types";
import type { ProductVariantDefinition } from "./variants";

/** Customer-facing commercial presentation states for APP / Product Center cards. */
export type Agent2ProductCardState =
  | "owned"
  | "available"
  | "published"
  | "dependency_required"
  | "unavailable"
  | "info_only";

export type Agent2ProductCardContract = {
  productKey: string;
  cardState: Agent2ProductCardState;
  /** Never true from registry_fallback alone. */
  purchasable: false | true;
  /** True only when Core APP source is core and visible. */
  corePublished: boolean;
  /** Registry listing without Core publish — discovery only. */
  registryFallback: boolean;
  checkoutCta: CatalogCheckoutCta;
  dependsOnProductKeys: string[];
  /** Design Pack only — selected install entitlement. */
  designPack?: {
    siteScope: "per_site_license";
    entitlement: DesignPackEntitlement;
    orgWideUnlockForbidden: true;
  };
};

function isPurchasableCta(cta: CatalogCheckoutCta): boolean {
  return cta.kind === "buy" && cta.enabled === true;
}

/**
 * Resolve Agent 2 card state for a unified catalog product.
 * Fail-closed: registry_fallback → info_only / unavailable, never available/purchasable.
 */
export function resolveAgent2ProductCardState(input: {
  product: UnifiedCatalogProduct;
  variant?: ProductVariantDefinition | null;
  interval?: "month" | "year";
  /** Design Pack site scope inputs — ignored for other products. */
  designPackScope?: {
    entitledInstallIds?: readonly string[] | null;
    selectedInstallId?: string | null;
    hasActiveKompisWeb?: boolean | null;
    activeProductKeys?: readonly string[] | null;
  };
}): Agent2ProductCardContract {
  const { product } = input;
  const registryFallback = product.app.source === "registry_fallback";
  const corePublished =
    product.app.source === "core" && product.app.visibleInStore === true;
  const checkoutCta = resolveAppCheckoutCta({
    product,
    variant: input.variant ?? null,
    interval: input.interval ?? "month",
  });

  let cardState: Agent2ProductCardState;
  if (product.entitlementActive && product.purchaseReadiness === "active_open") {
    cardState = "owned";
  } else if (product.productKey === "design_pack") {
    const entitlement = resolveDesignPackEntitlement({
      activeProductKeys: input.designPackScope?.activeProductKeys,
      entitledInstallIds: input.designPackScope?.entitledInstallIds,
      selectedInstallId: input.designPackScope?.selectedInstallId,
      hasActiveKompisWeb: input.designPackScope?.hasActiveKompisWeb,
    });
    if (entitlement.active) {
      cardState = "owned";
    } else if (entitlement.reason === "requires_kompis_web") {
      cardState = "dependency_required";
    } else if (registryFallback || product.purchaseReadiness === "info_only") {
      cardState = "info_only";
    } else if (!corePublished) {
      cardState = "unavailable";
    } else {
      cardState = "info_only";
    }
    return {
      productKey: product.productKey,
      cardState,
      purchasable: false,
      corePublished,
      registryFallback,
      checkoutCta: registryFallback
        ? { kind: "info_only" }
        : checkoutCta.kind === "buy"
          ? { kind: "buy", enabled: false, reason: "checkout_not_live" }
          : checkoutCta,
      dependsOnProductKeys:
        product.dependsOnProductKeys.length > 0
          ? product.dependsOnProductKeys
          : ["kompis_web"],
      designPack: {
        siteScope: "per_site_license",
        entitlement,
        orgWideUnlockForbidden: true,
      },
    };
  } else if (registryFallback) {
    cardState =
      product.purchaseReadiness === "info_only" ? "info_only" : "unavailable";
  } else if (!corePublished && product.app.source === "core") {
    cardState = "unavailable";
  } else if (product.purchaseReadiness === "info_only") {
    cardState = "info_only";
  } else if (product.purchaseReadiness === "checkout_ready" && corePublished) {
    cardState = "available";
  } else if (corePublished) {
    cardState = "published";
  } else {
    cardState = "unavailable";
  }

  const sealedCta: CatalogCheckoutCta = registryFallback
    ? product.purchaseReadiness === "active_open" && product.openHref
      ? { kind: "open", href: product.openHref }
      : { kind: "info_only" }
    : checkoutCta;

  return {
    productKey: product.productKey,
    cardState,
    purchasable: isPurchasableCta(sealedCta),
    corePublished,
    registryFallback,
    checkoutCta: sealedCta,
    dependsOnProductKeys: product.dependsOnProductKeys,
  };
}

/** Paths Agent 2 must consume — do not duplicate writers. */
export const AGENT2_PRODUCT_CARD_OWNERSHIP = {
  owner: "agent_1" as const,
  sharedTypesPath: "lib/product-catalog/agent2-card-states.ts",
  appViewModelPath: "lib/product-catalog/app-storefront-view-model.ts",
  designPackEntitlementPath: "lib/kompis-design-pack/product.ts",
  partnerReusePath: "lib/product-catalog/partner-storefront-view-model.ts",
  uiOwner: "agent_2" as const,
  forbidden: [
    "Hardcoded Design Pack customer price",
    "Org-wide design_pack unlock without entitledInstallIds",
    "Buy CTA while registry_fallback or purchaseCtaAllowed=false",
    "Parallel product catalog writers",
  ],
} as const;
