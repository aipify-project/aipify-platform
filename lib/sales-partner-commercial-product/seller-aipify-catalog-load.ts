/**
 * Aipify product catalog rows for CSP seller panel — Core SALE channel + variant commission.
 * Never invents commission; customer prices from Core variants when resolved.
 * Never silently omits published SALE products when variant lookup fails.
 */

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isCspLinkCode } from "@/lib/certified-sales-partner/attribution-policy";
import { callCspRpc } from "@/lib/certified-sales-partner/core-rpc";
import { evaluateCspCopyLinkEligibility } from "@/lib/certified-sales-partner/copy-link-eligibility";
import {
  CSP_LINK_ELIGIBLE_PARTNER_STATUSES,
  parsePartnerOverview,
  type CspParsedOverview,
} from "@/lib/certified-sales-partner/partner-overview";
import { parseCspPortalView, type CspPortalView } from "@/lib/certified-sales-partner/portal-view";
import { enrichCatalogProductsWithApprovedMedia } from "@/lib/product-catalog/content-media-enrich";
import { buildPartnerStorefrontViewModel } from "@/lib/product-catalog/partner-storefront-view-model";
import {
  extractPartnerCommissionSlots,
  loadPartnerProductVariantsBundle,
  type PartnerVariantCommissionSlot,
} from "@/lib/product-catalog/partner-variant-commission-read";
import { decodeCommissionAdminTermsNotes } from "@/lib/product-catalog/commission-admin-terms";
import {
  priceForInterval,
  type ProductVariantDefinition,
} from "@/lib/product-catalog/variants";
import { CANONICAL_PRODUCT_REGISTRY } from "@/lib/product-catalog/registry";
import type { ProductCatalogLocaleCode, UnifiedCatalogProduct } from "@/lib/product-catalog/types";
import { mapPool } from "@/lib/util/map-pool";
import {
  defaultProductCommissionDraft,
  type ProductCommissionRegisterDraft,
  type ProductEarningTrigger,
} from "./product-commission-register";
import { SELLER_COMPANY_NAV_AIPIFY_ID } from "./seller-company-nav";
import {
  resolveSellerAipifyLifecycle,
  sellerAipifyCanShowCommission,
} from "./seller-aipify-lifecycle";
import type {
  SellerProductAvailabilityStatus,
  SellerSalesProductInput,
} from "./seller-sales-products";
import { overlayPublicSellerCatalog } from "./public-seller-catalog-overlay";
import {
  loadEligiblePublicSellerPublishedCatalogSeed,
  preparePublicSellerSalesJourney,
} from "@/lib/platform/public-seller-canonical-csp";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import type {
  SellerAipifyCatalogLoadResult,
  SellerCatalogProjectionNotice,
} from "./seller-aipify-catalog-load-result";

export type { SellerAipifyCatalogLoadResult, SellerCatalogProjectionNotice };

/** Bound Core variant RPCs — serial N+1 was a seller products critical-path cost. */
const SELLER_VARIANT_BUNDLE_CONCURRENCY = 4;

function earningTriggerFromSlotNotes(
  slot: PartnerVariantCommissionSlot,
): { trigger: ProductEarningTrigger; authoritative: boolean } {
  // Core-encoded terms when present; otherwise same interval defaults as Platform modal.
  const terms = decodeCommissionAdminTermsNotes(slot.notes, slot.billingInterval);
  let trigger: ProductEarningTrigger = "first_confirmed_payment";
  if (terms.frequency === "recurring") {
    trigger = "every_qualifying_payment";
  } else if (terms.qualification === "second_confirmed_paid_period") {
    trigger = "second_distinct_paid_period";
  }
  return {
    trigger,
    // Configured slots always expose trigger/frequency (notes or interval defaults).
    authoritative: true,
  };
}

function applySlotToDraft(
  draft: ProductCommissionRegisterDraft,
  slot: PartnerVariantCommissionSlot | undefined,
): { commissionOk: boolean; triggerAuthoritative: boolean } {
  if (!slot || slot.status === "not_configured" || slot.status === "free_variant") {
    return { commissionOk: false, triggerAuthoritative: false };
  }
  const trigger = earningTriggerFromSlotNotes(slot);
  draft.earningTrigger = trigger.trigger;
  if (slot.status === "percent" && slot.ratePct != null) {
    draft.mode = "percent";
    draft.percentRate = slot.ratePct;
    draft.fixedAmountMajor = null;
    return { commissionOk: true, triggerAuthoritative: trigger.authoritative };
  }
  if (slot.status === "fixed" || slot.status === "explicit_zero") {
    draft.mode = "fixed";
    draft.fixedAmountMajor = slot.amountMajor ?? 0;
    draft.percentRate = null;
    return { commissionOk: true, triggerAuthoritative: trigger.authoritative };
  }
  return { commissionOk: false, triggerAuthoritative: false };
}

/** Prefer signed Core media, then public registry visual — never invent URLs. */
export function resolveAuthoritativeProductImageUrl(input: {
  logoSrc?: string | null;
  heroImagePath?: string | null;
}): string | null {
  const logo = input.logoSrc?.trim() || null;
  if (logo) return logo;
  const hero = input.heroImagePath?.trim() || null;
  return hero || null;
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

function familyTitle(productKey: string, locale: string, overviewTitle: string | null): string {
  const entry = CANONICAL_PRODUCT_REGISTRY.find((row) => row.productKey === productKey);
  const code = (locale.split("-")[0] ?? "en") as ProductCatalogLocaleCode;
  const fromRegistry = entry?.copy[code]?.title?.trim() || entry?.copy.en?.title?.trim();
  if (fromRegistry) return fromRegistry;
  const overview = overviewTitle?.trim();
  if (overview) return overview;
  return productKey.replace(/_/g, " ");
}

function shellDraft(
  productKey: string,
  locale: string,
  overviewTitle: string | null,
): ProductCommissionRegisterDraft {
  return {
    ...defaultProductCommissionDraft(),
    productName: familyTitle(productKey, locale, overviewTitle),
    publicationStatus: "published",
    fixedAmountMajor: null,
    percentRate: null,
  };
}

export async function loadSellerAipifyCatalogForPanel(input: {
  supabase: SupabaseClient;
  locale: string;
}): Promise<SellerAipifyCatalogLoadResult> {
  const user = await getAuthenticatedUserFromSession(input.supabase);
  if (user) {
    try {
      await preparePublicSellerSalesJourney({ supabase: input.supabase, authUserId: user.id });
    } catch {
      // Catalog stays closed until Core seller identity can be read.
    }
  }
  let catalog = await loadCspSellerAipifyCatalogForPanel(input);
  if (user && catalog.notice === "partner_not_found") {
    catalog = await loadCspSellerAipifyCatalogForPanel(input);
  }
  if (user && catalog.notice === "partner_not_found") {
    const published = await loadPublishedPublicSellerCatalogForPanel(input, user.id);
    if (published) catalog = published;
  }
  return overlayPublicSellerCatalog({ supabase: input.supabase, catalog });
}

async function loadPublishedPublicSellerCatalogForPanel(
  input: { supabase: SupabaseClient; locale: string },
  authUserId: string,
): Promise<SellerAipifyCatalogLoadResult | null> {
  const seed = await loadEligiblePublicSellerPublishedCatalogSeed(authUserId);
  if (!seed) return null;
  const overview: CspParsedOverview = {
    partnerId: seed.partnerId,
    partnerStatus: seed.partnerStatus,
    displayName: null,
    country: null,
    legalBusinessName: null,
    agreementAccepted: null,
    products: seed.products.map((row) => ({
      id: row.id,
      productKey: row.productKey,
      fixedCommissionAmount: row.fixedCommissionAmount,
      currency: row.currency,
      certificationStatus: row.certificationStatus,
    })),
    certifications: seed.certifications.map((row) => ({
      productId: row.productId,
      productKey: row.productKey,
      status: row.status,
      score: null,
      passedAt: null,
    })),
  };
  const portal: CspPortalView = parseCspPortalView({
    found: true,
    partner: { id: seed.partnerId, status: seed.partnerStatus },
    products: seed.products.map((row) => ({
      id: row.id,
      product_key: row.productKey,
      certification_status: row.certificationStatus,
    })),
    certifications: seed.certifications.map((row) => ({
      product_id: row.productId,
      product_key: row.productKey,
      status: row.status,
    })),
    links: [],
  });
  return projectSellerAipifyCatalogFromOverview(input, overview, portal);
}

async function loadCspSellerAipifyCatalogForPanel(input: {
  supabase: SupabaseClient;
  locale: string;
}): Promise<SellerAipifyCatalogLoadResult> {
  const empty = (
    notice: string | null,
    extras?: Partial<SellerAipifyCatalogLoadResult>,
  ): SellerAipifyCatalogLoadResult => ({
    coreReady: false,
    sellerActive: false,
    partnerStatus: null,
    aipifyLifecycle: "not_applied",
    generalReferralToken: null,
    referralChannel: null,
    referralPathStyle: "csp",
    promoteAllowedByProductKey: {},
    certificationStatusByProductKey: {},
    products: [],
    notices: [],
    notice,
    ...extras,
  });

  const overviewRpc = await callCspRpc(input.supabase, "csp_get_partner_overview");
  if (!overviewRpc.ready) {
    // Transport / auth / Core errors must not look like "never applied".
    if (overviewRpc.error === "partner_not_found") {
      return empty("partner_not_found", {
        coreReady: true,
        aipifyLifecycle: "not_applied",
      });
    }
    if (overviewRpc.error === "unauthorized") {
      return empty("session_unavailable", {
        coreReady: false,
        aipifyLifecycle: "temporarily_unavailable",
      });
    }
    return empty("core_partner_overview_unavailable", {
      coreReady: false,
      aipifyLifecycle: "temporarily_unavailable",
    });
  }
  const overview = parsePartnerOverview(overviewRpc.data);
  const portal = parseCspPortalView(overviewRpc.data);
  if (!overview.partnerId) {
    return empty("partner_not_found", {
      coreReady: true,
      aipifyLifecycle: "not_applied",
    });
  }

  return projectSellerAipifyCatalogFromOverview(input, overview, portal);
}

async function projectSellerAipifyCatalogFromOverview(
  input: { supabase: SupabaseClient; locale: string },
  overview: CspParsedOverview,
  portal: CspPortalView,
): Promise<SellerAipifyCatalogLoadResult> {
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

  // Shared Core media projection — same enrich path as APP Product Store / Platform.
  let enrichedProducts: UnifiedCatalogProduct[] = vm.products;
  try {
    enrichedProducts = await enrichCatalogProductsWithApprovedMedia(input.supabase, {
      products: vm.products,
      locale: input.locale,
      channel: "sale",
    });
  } catch {
    // Soft-fail: registry presentation only (never invent signed URLs).
    enrichedProducts = vm.products;
  }
  const mediaByProductKey = new Map(
    enrichedProducts.map((row) => [row.productKey, row] as const),
  );

  const promoteAllowedByProductKey: Record<string, boolean> = {};
  const certificationStatusByProductKey: Record<string, string | null> = {};
  for (const cert of overview.certifications) {
    if (cert.productKey) {
      certificationStatusByProductKey[cert.productKey] = cert.status;
    }
  }
  for (const published of overview.products) {
    if (published.productKey && published.certificationStatus) {
      certificationStatusByProductKey[published.productKey] =
        certificationStatusByProductKey[published.productKey] ??
        published.certificationStatus;
    }
  }

  const products: SellerSalesProductInput[] = [];
  const notices: SellerCatalogProjectionNotice[] = [];

  const variantLoads = await mapPool(
    enrichedProducts,
    SELLER_VARIANT_BUNDLE_CONCURRENCY,
    async (product) => ({
      product,
      loaded: await loadPartnerProductVariantsBundle(input.supabase, product.productKey),
    }),
  );

  for (const { product, loaded } of variantLoads) {
    const eligibility = evaluateCspCopyLinkEligibility(overview, product.productKey);
    promoteAllowedByProductKey[product.productKey] = eligibility.allowed;
    const familyCertStatus =
      certificationStatusByProductKey[product.productKey] ??
      (eligibility.reason === "not_certified" ? "not_started" : null);
    if (familyCertStatus != null) {
      certificationStatusByProductKey[product.productKey] = familyCertStatus;
    }
    const media = mediaByProductKey.get(product.productKey) ?? product;
    const imageUrl = resolveAuthoritativeProductImageUrl({
      logoSrc: media.logoSrc,
      heroImagePath: media.heroImagePath,
    });
    const shortDescription =
      media.description?.trim() || media.tagline?.trim() || null;

    if (!loaded.ok) {
      notices.push({ productKey: product.productKey, reason: "variants_read_failed" });
      const draft = shellDraft(product.productKey, input.locale, product.title);
      draft.imageUrl = imageUrl;
      draft.shortDescription = shortDescription;
      products.push({
        id: `${product.productKey}::unavailable::month`,
        draft,
        companyId: SELLER_COMPANY_NAV_AIPIFY_ID,
        sortOrder: 0,
        commissionAuthoritative: false,
        earningTriggerAuthoritative: false,
        availabilityStatus: "variants_unavailable",
        certificationStatus: familyCertStatus,
      });
      continue;
    }

    const variants = loaded.variants.filter((v) => v.active);
    if (variants.length === 0) {
      notices.push({ productKey: product.productKey, reason: "no_active_variants" });
      const draft = shellDraft(product.productKey, input.locale, product.title);
      draft.imageUrl = imageUrl;
      draft.shortDescription = shortDescription;
      products.push({
        id: `${product.productKey}::no_variant::month`,
        draft,
        companyId: SELLER_COMPANY_NAV_AIPIFY_ID,
        sortOrder: 0,
        commissionAuthoritative: false,
        earningTriggerAuthoritative: false,
        availabilityStatus: "data_unavailable",
        certificationStatus: familyCertStatus,
      });
      continue;
    }

    const slots = extractPartnerCommissionSlots(product.productKey, loaded.variants);
    const slotIndex = new Map(
      slots.map((s) => [`${s.variantKey}::${s.billingInterval}`, s]),
    );

    for (const variant of variants) {
      for (const interval of intervalsForVariant(variant)) {
        const slot = slotIndex.get(`${variant.variantKey}::${interval}`);
        const priceMajor = customerPriceMajor(variant, interval);
        const draft: ProductCommissionRegisterDraft = {
          ...defaultProductCommissionDraft(),
          productName:
            variant.customerLabel?.trim() ||
            familyTitle(product.productKey, input.locale, product.title),
          publicationStatus: "published",
          currency:
            variant.monthlyPrice?.currency ??
            variant.yearlyPrice?.currency ??
            variant.oneTimePrice?.currency ??
            "",
          referencePriceMajor: priceMajor,
          isSubscriptionProduct: interval !== "one_time",
          // Canonical product media from shared Core enrich (variant media N/A → product).
          imageUrl,
          shortDescription,
          // Reset default amounts — only show when Core commission rule exists.
          fixedAmountMajor: null,
          percentRate: null,
        };
        const applied = applySlotToDraft(draft, slot);
        let availabilityStatus: SellerProductAvailabilityStatus = "active_for_seller_sales";
        if (!eligibility.allowed) {
          availabilityStatus = "certification_required";
        }
        const id = `${product.productKey}::${variant.variantKey}::${interval}`;
        products.push({
          id,
          draft,
          companyId: SELLER_COMPANY_NAV_AIPIFY_ID,
          sortOrder: variant.sortOrder,
          commissionAuthoritative: applied.commissionOk,
          earningTriggerAuthoritative:
            applied.commissionOk && applied.triggerAuthoritative,
          availabilityStatus,
          certificationStatus: familyCertStatus,
        });
      }
    }
  }

  const hasEligibleProductLink = Object.values(promoteAllowedByProductKey).some(Boolean);
  const aipifyLifecycle = resolveSellerAipifyLifecycle({
    partnerStatus: overview.partnerStatus,
    hasEligibleProductLink: hasEligibleProductLink && Boolean(generalReferralToken),
  });

  const commissionVisible = sellerAipifyCanShowCommission(aipifyLifecycle);
  if (!commissionVisible) {
    for (const row of products) {
      row.commissionAuthoritative = false;
      row.earningTriggerAuthoritative = false;
      row.draft = {
        ...row.draft,
        fixedAmountMajor: null,
        percentRate: null,
      };
    }
  }

  return {
    coreReady: true,
    sellerActive,
    partnerStatus: overview.partnerStatus,
    aipifyLifecycle,
    generalReferralToken,
    referralChannel,
    referralPathStyle: "csp",
    promoteAllowedByProductKey,
    certificationStatusByProductKey,
    products,
    notices,
    notice:
      products.length === 0
        ? "no_published_sale_variants"
        : notices.length > 0
          ? "partial_variant_projection"
          : null,
  };
}
