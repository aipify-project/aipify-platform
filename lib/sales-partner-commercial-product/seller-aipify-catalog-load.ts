/**
 * Aipify product catalog rows for CSP seller panel — Core SALE channel + variant commission.
 * Never invents commission; customer prices from Core variants when resolved.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { isCspLinkCode } from "@/lib/certified-sales-partner/attribution-policy";
import { callCspRpc } from "@/lib/certified-sales-partner/core-rpc";
import { evaluateCspCopyLinkEligibility } from "@/lib/certified-sales-partner/copy-link-eligibility";
import {
  CSP_LINK_ELIGIBLE_PARTNER_STATUSES,
  parsePartnerOverview,
} from "@/lib/certified-sales-partner/partner-overview";
import { parseCspPortalView } from "@/lib/certified-sales-partner/portal-view";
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
  /**
   * Core-issued attribution code from `csp_get_partner_overview.links`
   * (`csp-` + 12 hex). Never invented. Null when Core has no active code.
   */
  generalReferralToken: string | null;
  /** Channel origin for the selected Core link — used when building public paths. */
  referralChannel: string | null;
  /** productKey → certification + publication + public destination gates. */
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
  interval: "month" | "year" | "one_time",
): number | null {
  const price =
    interval === "one_time"
      ? variant.oneTimePrice
      : priceForInterval(variant, interval);
  if (!price || price.amountMajor == null || !Number.isFinite(price.amountMajor)) return null;
  return price.amountMajor;
}

function intervalsForVariant(
  variant: ProductVariantDefinition,
): Array<"month" | "year" | "one_time"> {
  const out: Array<"month" | "year" | "one_time"> = [];
  if (variant.monthlyPrice?.amountMajor != null) out.push("month");
  if (variant.yearlyPrice?.amountMajor != null) out.push("year");
  if (variant.oneTimePrice?.amountMajor != null) out.push("one_time");
  // Free / quote variants may still need a commission slot row with null price.
  if (out.length === 0) {
    if (variant.monthlyPrice) out.push("month");
    else if (variant.yearlyPrice) out.push("year");
    else if (variant.oneTimePrice) out.push("one_time");
    else out.push("month", "year");
  }
  return out;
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
      generalReferralToken: null,
      referralChannel: null,
      promoteAllowedByProductKey: {},
      products: [],
      notice: "core_partner_overview_unavailable",
    };
  }
  const overview = parsePartnerOverview(overviewRpc.data);
  const portal = parseCspPortalView(overviewRpc.data);
  if (!overview.partnerId) {
    return {
      coreReady: false,
      sellerActive: false,
      generalReferralToken: null,
      referralChannel: null,
      promoteAllowedByProductKey: {},
      products: [],
      notice: "partner_not_found",
    };
  }

  const sellerActive =
    overview.partnerStatus !== null &&
    (CSP_LINK_ELIGIBLE_PARTNER_STATUSES as readonly string[]).includes(overview.partnerStatus);

  const activeCoreLink = portal.links.find(
    (link) => link.active && isCspLinkCode(link.code),
  );
  const generalReferralToken = activeCoreLink?.code ?? null;
  const referralChannel = activeCoreLink?.channel ?? "referral_link";

  const vm = buildPartnerStorefrontViewModel({
    locale: input.locale as "en",
    overviewProducts: overview.products,
    coreReady: true,
  });

  const promoteAllowedByProductKey: Record<string, boolean> = {};
  const products: Array<{ id: string; draft: ProductCommissionRegisterDraft }> = [];

  for (const product of vm.products) {
    const eligibility = evaluateCspCopyLinkEligibility(overview, product.productKey);
    promoteAllowedByProductKey[product.productKey] = eligibility.allowed;

    const loaded = await loadPartnerProductVariantsBundle(input.supabase, product.productKey);
    const variants = loaded.ok ? loaded.variants : [];
    if (variants.length === 0) continue;

    const slots = extractPartnerCommissionSlots(product.productKey, variants);
    const slotIndex = new Map(
      slots.map((s) => [`${s.variantKey}::${s.billingInterval}`, s]),
    );

    for (const variant of variants) {
      if (!variant.active) continue;
      for (const interval of intervalsForVariant(variant)) {
        const slot = slotIndex.get(`${variant.variantKey}::${interval}`);
        const priceMajor = customerPriceMajor(variant, interval);
        const draft: ProductCommissionRegisterDraft = {
          ...defaultProductCommissionDraft(),
          productName:
            variant.customerLabel?.trim() || product.title?.trim() || product.productKey,
          publicationStatus: "published",
          currency: variant.monthlyPrice?.currency
            ?? variant.yearlyPrice?.currency
            ?? variant.oneTimePrice?.currency
            ?? "NOK",
          referencePriceMajor: priceMajor,
          isSubscriptionProduct: interval !== "one_time",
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
    generalReferralToken,
    referralChannel,
    promoteAllowedByProductKey,
    products,
    notice: products.length === 0 ? "no_published_sale_variants" : null,
  };
}