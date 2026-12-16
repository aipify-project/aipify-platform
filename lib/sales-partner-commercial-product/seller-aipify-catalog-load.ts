/**
 * Aipify product catalog rows for CSP seller panel — Core SALE channel + variant commission.
 * Never invents commission; customer prices from Core variants when resolved.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { callCspRpc } from "@/lib/certified-sales-partner/core-rpc";
import {
  CSP_LINK_ELIGIBLE_PARTNER_STATUSES,
  evaluateSalesLinkGates,
  parsePartnerOverview,
} from "@/lib/certified-sales-partner/partner-overview";
import { buildPartnerStorefrontViewModel } from "@/lib/product-catalog/partner-storefront-view-model";
import {
  extractPartnerCommissionSlots,
  loadPartnerProductVariantsBundle,
  type PartnerVariantCommissionSlot,
} from "@/lib/product-catalog/partner-variant-commission-read";
import {
  priceForInterval,
  type ProductVariantDefinition,
} from "@/lib/product-catalog/variants";
import {
  defaultProductCommissionDraft,
  type ProductCommissionRegisterDraft,
} from "./product-commission-register";

export type SellerAipifyCatalogLoadResult = {
  coreReady: boolean;
  /** Partner status allows sales-link issuance (approved / active / certified). */
  sellerActive: boolean;
  /** productKey → certification + publication gates passed (never invent token). */
  promoteAllowedByProductKey: Record<string, boolean>;
  products: Array<{ id: string; draft: ProductCommissionRegisterDraft }>;
  notice: string | null;
};

function applySlotToDraft(
  draft: ProductCommissionRegisterDraft,
  slot: PartnerVariantCommissionSlot | undefined,
): boolean {
  if (!slot || slot.status === "not_configured" || slot.status === "free_variant") {
    return false;
  }
  if (slot.status === "percent" && slot.ratePct != null) {
    draft.mode = "percent";
    draft.percentRate = slot.ratePct;
    draft.fixedAmountMajor = null;
    return true;
  }
  if (slot.status === "fixed" || slot.status === "explicit_zero") {
    draft.mode = "fixed";
    draft.fixedAmountMajor = slot.amountMajor ?? 0;
    draft.percentRate = null;
    return true;
  }
  return false;
}

function customerPriceMajor(
  variant: ProductVariantDefinition,
  interval: "month" | "year",
): number | null {
  const price = priceForInterval(variant, interval);
  if (!price || price.amountMajor == null || !Number.isFinite(price.amountMajor)) return null;
  return price.amountMajor;
}

export async function loadSellerAipifyCatalogForPanel(input: {
  supabase: SupabaseClient;
  locale: string;
}): Promise<SellerAipifyCatalogLoadResult> {
  const overviewRpc = await callCspRpc(input.supabase, "csp_get_partner_overview");
  if (!overviewRpc.ready) {
    return {
      coreReady: false,
      sellerActive: false,
      promoteAllowedByProductKey: {},
      products: [],
      notice: "core_partner_overview_unavailable",
    };
  }
  const overview = parsePartnerOverview(overviewRpc.data);
  if (!overview.partnerId) {
    return {
      coreReady: false,
      sellerActive: false,
      promoteAllowedByProductKey: {},
      products: [],
      notice: "partner_not_found",
    };
  }

  const sellerActive =
    overview.partnerStatus !== null &&
    (CSP_LINK_ELIGIBLE_PARTNER_STATUSES as readonly string[]).includes(overview.partnerStatus);

  const vm = buildPartnerStorefrontViewModel({
    locale: input.locale as "en",
    overviewProducts: overview.products,
    coreReady: true,
  });

  const promoteAllowedByProductKey: Record<string, boolean> = {};
  const products: Array<{ id: string; draft: ProductCommissionRegisterDraft }> = [];

  for (const product of vm.products) {
    const gates = evaluateSalesLinkGates(overview, product.productKey);
    promoteAllowedByProductKey[product.productKey] = gates.allowed;

    const loaded = await loadPartnerProductVariantsBundle(input.supabase, product.productKey);
    const variants = loaded.ok ? loaded.variants : [];
    if (variants.length === 0) continue;

    const slots = extractPartnerCommissionSlots(product.productKey, variants);
    const slotIndex = new Map(
      slots.map((s) => [`${s.variantKey}::${s.billingInterval}`, s]),
    );

    for (const variant of variants) {
      if (!variant.active) continue;
      for (const interval of ["month", "year"] as const) {
        const slot = slotIndex.get(`${variant.variantKey}::${interval}`);
        const priceMajor = customerPriceMajor(variant, interval);
        const draft: ProductCommissionRegisterDraft = {
          ...defaultProductCommissionDraft(),
          productName:
            variant.customerLabel?.trim() || product.title?.trim() || product.productKey,
          publicationStatus: "published",
          currency: "NOK",
          referencePriceMajor: priceMajor,
          isSubscriptionProduct: true,
        };
        applySlotToDraft(draft, slot);
        const id = `${product.productKey}::${variant.variantKey}::${interval}`;
        products.push({ id, draft });
      }
    }
  }

  return {
    coreReady: true,
    sellerActive,
    promoteAllowedByProductKey,
    products,
    notice: products.length === 0 ? "no_published_sale_variants" : null,
  };
}