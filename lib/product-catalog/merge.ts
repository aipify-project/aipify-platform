import { KOMPIS_WEB_PLANNED_CATALOG } from "@/lib/certified-sales-partner/academy/kompis-web-lessons";
import { resolveStoreCategoryId } from "@/lib/app-portal/customer-catalog/categories";
import { WEBSITE_KOMPIS_PLAN_CATALOG } from "@/lib/website-kompis-plans/catalog";
import {
  mergeAdminGrantDependencies,
  resolveCanonicalProductVisualPath,
} from "./admin-grant-policy";
import { PERCENT_COMMISSION_BLOCKED_REASON } from "./percent-commission-contract";
import { getCanonicalProduct, CANONICAL_PRODUCT_REGISTRY } from "./registry";
import type {
  ProductCatalogLocaleCode,
  UnifiedCatalogProduct,
  UnifiedProductChannelState,
} from "./types";
import type { ProductVariantDefinition } from "./variants";

const LEGACY_FAMILY_TITLE =
  /^(Buddy Web|Buddy Business|Kompis Företag|Kompis Virksomhed|Buddy Веб-сайт|Buddy Бізнес-довідник|Buddy Firma|Buddy Empresa|Buddy Бізнес)$/i;

/** Prefer commercial locale copy over technical keys / empty Core titles. */
function resolveDisplayTitle(
  productKey: string,
  coreTitle: string | null | undefined,
  localeTitle: string,
): string {
  const trimmed = typeof coreTitle === "string" ? coreTitle.trim() : "";
  if (!trimmed) return localeTitle;
  if (trimmed.toLowerCase() === productKey.toLowerCase()) return localeTitle;
  if (/^[a-z0-9]+(_[a-z0-9]+)+$/i.test(trimmed)) return localeTitle;
  if (LEGACY_FAMILY_TITLE.test(trimmed)) return localeTitle;
  return trimmed;
}

export type CoreSalesProductRow = {
  id: string;
  productKey: string;
  title?: string | null;
  currency: string | null;
  fixedCommissionAmount: number | null;
  published: boolean;
  updatedAt?: string | null;
  /**
   * Present only after Core channel SQL. `null`/`undefined` = column not available —
   * APP visibility may use controlled registry fallback (never pretend Core persisted it).
   */
  publishApp?: boolean | null;
  /** Present only after Core channel SQL; until then SALE uses legacy `published`. */
  publishSale?: boolean | null;
  /** Core taxonomy — null/empty means unconfigured (never invent). */
  productType?: string | null;
  categoryId?: string | null;
  dependsOnProductKeys?: string[];
};

export type AppEntitlementHint = {
  productKey: string;
  active: boolean;
};

function resolveCopy(
  def: ReturnType<typeof getCanonicalProduct>,
  locale: ProductCatalogLocaleCode
) {
  if (!def) {
    return {
      title: "Unknown product",
      tagline: "",
      description: "",
      localeApproved: false,
    };
  }
  const exact = def.copy[locale];
  if (exact) return exact;
  const en = def.copy.en;
  if (en) {
    return { ...en, localeApproved: false };
  }
  return {
    title: def.productKey,
    tagline: "",
    description: "",
    localeApproved: false,
  };
}

/**
 * APP channel: Core `publish_app` wins when present.
 * If a Core product row exists but the channel flag is absent from the payload,
 * never invent APP publication from registry defaults (Platform overview may omit
 * the flag until channel RPC enrichment lands).
 * Registry fallback applies only when there is no Core product row at all.
 */
function appChannel(
  def: NonNullable<ReturnType<typeof getCanonicalProduct>>,
  core: CoreSalesProductRow | undefined,
  coreChannelApplied: boolean,
): UnifiedProductChannelState {
  if (core && typeof core.publishApp === "boolean") {
    return core.publishApp
      ? { status: "published", visibleInStore: true, source: "core" }
      : { status: "unpublished", visibleInStore: false, source: "core" };
  }
  if (core) {
    return {
      status: "blocked_needs_sql",
      visibleInStore: false,
      source: "none",
    };
  }
  // When Core APP channel RPC is applied, empty/missing publish_app means not listed —
  // never fill the storefront from registry seeds.
  if (coreChannelApplied) {
    return { status: "unpublished", visibleInStore: false, source: "core" };
  }
  if (def.defaultAppPublished) {
    return {
      status: "blocked_needs_sql",
      visibleInStore: true,
      source: "registry_fallback",
    };
  }
  return { status: "unpublished", visibleInStore: false, source: "none" };
}

function saleChannel(
  def: NonNullable<ReturnType<typeof getCanonicalProduct>>,
  core: CoreSalesProductRow | undefined
): UnifiedProductChannelState {
  if (core) {
    const salePublished =
      typeof core.publishSale === "boolean" ? core.publishSale : core.published;
    return salePublished
      ? { status: "published", visibleInStore: true, source: "core" }
      : { status: "unpublished", visibleInStore: false, source: "core" };
  }
  if (def.defaultSaleEligible) {
    return { status: "not_configured", visibleInStore: false, source: "none" };
  }
  return { status: "unpublished", visibleInStore: false, source: "none" };
}

function customerPrice(productKey: string): UnifiedCatalogProduct["customerPrice"] {
  if (productKey === "kompis_web") {
    const standard = WEBSITE_KOMPIS_PLAN_CATALOG.find((p) => p.id === "standard");
    return {
      currency: KOMPIS_WEB_PLANNED_CATALOG.currency,
      fromMonthly: KOMPIS_WEB_PLANNED_CATALOG.standard.monthlyPriceNok,
      fromYearly: standard?.annualPrice
        ? Number(standard.annualPrice.amountDisplay.replace(/\s/g, ""))
        : null,
      status: "planned_not_stripe_live",
    };
  }
  return { currency: "NOK", fromMonthly: null, fromYearly: null, status: "unavailable" };
}

/**
 * Planned/reference variants for known products (editor scaffolds + offline demos).
 * NOT authoritative customer pricing once Core variants resolve —
 * use applyAuthoritativeCorePricing / get_csp_product_variants_bundle instead.
 * Source of planned Kompis Web quotas: WEBSITE_KOMPIS_PLAN_CATALOG
 * (150 / 2500 / 10000 — not a hardcoded 6000). Annual renews answers monthly.
 */
export function variantsForProduct(productKey: string): ProductVariantDefinition[] {
  if (productKey !== "kompis_web") return [];
  return WEBSITE_KOMPIS_PLAN_CATALOG.map((plan, index) => ({
    variantKey: `${productKey}_${plan.id}`,
    productKey,
    adminName: plan.id,
    // Storage label uses unit key; UI formats via formatVariantQuotaLabel(locale).
    customerLabel:
      plan.answerQuota != null
        ? String(plan.answerQuota)
        : plan.id,
    sortOrder: index,
    active: true,
    recommended: plan.id === "standard",
    quotaValue: plan.answerQuota,
    quotaUnit: "answers",
    quotaKind: plan.quotaKind,
    annualRenewsQuotaMonthly: plan.annualRenewsAnswersMonthly,
    monthlyPrice: plan.monthlyPrice
      ? {
          currency: plan.monthlyPrice.currency,
          amountMajor: Number(plan.monthlyPrice.amountDisplay.replace(/\s/g, "")),
          amountMinor: plan.monthlyPrice.amountMinor,
          interval: "month" as const,
          vatLabel: "unknown" as const,
          providerPriceId: null,
          purchasable: plan.checkoutEnabled,
        }
      : null,
    yearlyPrice: plan.annualPrice
      ? {
          currency: plan.annualPrice.currency,
          amountMajor: Number(plan.annualPrice.amountDisplay.replace(/\s/g, "")),
          amountMinor: plan.annualPrice.amountMinor,
          interval: "year" as const,
          vatLabel: "unknown" as const,
          providerPriceId: null,
          purchasable: plan.checkoutEnabled,
        }
      : null,
    oneTimePrice: null,
    features: [],
  }));
}

function purchaseReadiness(
  productKey: string,
  entitlement: AppEntitlementHint | undefined
): UnifiedCatalogProduct["purchaseReadiness"] {
  if (entitlement?.active) return "active_open";
  // Checkout is fail-closed in Production for these products today.
  if (productKey === "aipify_voice") return "info_only";
  // Design Pack: never imply buy until Stripe bind + checkout YES (Agent 1).
  if (productKey === "design_pack") return "info_only";
  return "contact";
}

function resolveCommission(core: CoreSalesProductRow | undefined): UnifiedCatalogProduct["commission"] {
  if (core?.fixedCommissionAmount != null && core.currency) {
    return {
      kind: "fixed",
      amount: core.fixedCommissionAmount,
      currency: core.currency,
    };
  }
  // Percent is never synthesised — callers may show blocked UI via helper below.
  return { kind: "unknown" };
}

/**
 * Legacy blocked-percent marker for honesty when a surface still needs to show
 * that percent settlement was historically gated. Prefer variant `ratePct` when configured.
 */
export function blockedPercentCommission(): Extract<
  UnifiedCatalogProduct["commission"],
  { kind: "percent" }
> {
  return { kind: "percent", blockedReason: PERCENT_COMMISSION_BLOCKED_REASON };
}

/** Activated percent model for Platform / seller display (rate from Core, never invented). */
export function percentCommissionModel(ratePct: number): Extract<
  UnifiedCatalogProduct["commission"],
  { kind: "percent" }
> {
  return { kind: "percent", ratePct };
}

/**
 * Merge canonical registry with Core SALE rows and optional APP entitlements.
 * Does not invent Core APP publication — registry fallback is labelled explicitly.
 *
 * `coreChannelApplied: true` means `csp_list_app_store_products` answered successfully.
 * Then APP listing is Core-only (including honest empty when publish_app count is 0).
 */
export function buildUnifiedCatalog(input: {
  locale: ProductCatalogLocaleCode;
  coreProducts?: CoreSalesProductRow[] | null;
  entitlements?: AppEntitlementHint[];
  /** When true, never use registry_fallback for APP visibility. */
  coreChannelApplied?: boolean;
}): UnifiedCatalogProduct[] {
  const coreByKey = new Map((input.coreProducts ?? []).map((row) => [row.productKey, row]));
  const entitlementByKey = new Map((input.entitlements ?? []).map((row) => [row.productKey, row]));
  const coreChannelApplied = input.coreChannelApplied === true;

  return CANONICAL_PRODUCT_REGISTRY.map((def) => {
    const core = coreByKey.get(def.productKey);
    const copy = resolveCopy(def, input.locale);
    const entitlement = entitlementByKey.get(def.productKey);
    const coreTitle = typeof core?.title === "string" ? core.title.trim() : "";
    const storeCategoryId = resolveStoreCategoryId({
      productKey: def.productKey,
      category:
        (typeof core?.categoryId === "string" && core.categoryId.trim() !== ""
          ? core.categoryId.trim()
          : null) ?? def.category,
    });
    return {
      productKey: def.productKey,
      sku: def.sku,
      category: def.category,
      storeCategoryId,
      productType: core?.productType ?? null,
      dependsOnProductKeys: mergeAdminGrantDependencies({
        productKey: def.productKey,
        coreDependsOnProductKeys: Array.isArray(core?.dependsOnProductKeys)
          ? core!.dependsOnProductKeys
          : [],
      }),
      // Localized commercial name; ignore Core titles that are empty or technical keys.
      title: resolveDisplayTitle(def.productKey, coreTitle, copy.title),
      tagline: copy.tagline,
      description: copy.description,
      localeApproved: copy.localeApproved,
      logoSrc: resolveCanonicalProductVisualPath(def.logoSrc) ?? def.logoSrc,
      heroImagePath:
        resolveCanonicalProductVisualPath(def.heroImagePath) ?? def.heroImagePath,
      accent: def.accent,
      letter: def.letter,
      openHref: def.openHref,
      moduleKey: def.moduleKey,
      app: appChannel(def, core, coreChannelApplied),
      sale: saleChannel(def, core),
      customerPrice: customerPrice(def.productKey),
      variants: variantsForProduct(def.productKey),
      commission: resolveCommission(core),
      coreProductId: core?.id ?? null,
      purchaseReadiness: purchaseReadiness(def.productKey, entitlement),
      entitlementActive: entitlement?.active === true,
      updatedAt: core?.updatedAt ?? null,
    };
  });
}

export function filterAppStoreProducts(products: UnifiedCatalogProduct[]): UnifiedCatalogProduct[] {
  return products.filter((p) => p.app.visibleInStore);
}

export function filterSalesCatalogProducts(products: UnifiedCatalogProduct[]): UnifiedCatalogProduct[] {
  return products.filter((p) => p.sale.visibleInStore);
}

export function assertChannelIsolation(products: UnifiedCatalogProduct[]): {
  appOnlyKeys: string[];
  saleOnlyKeys: string[];
  registryFallbackAppKeys: string[];
} {
  const appOnlyKeys = products
    .filter((p) => p.app.visibleInStore && !p.sale.visibleInStore)
    .map((p) => p.productKey);
  const saleOnlyKeys = products
    .filter((p) => p.sale.visibleInStore && !p.app.visibleInStore)
    .map((p) => p.productKey);
  const registryFallbackAppKeys = products
    .filter((p) => p.app.source === "registry_fallback")
    .map((p) => p.productKey);
  return { appOnlyKeys, saleOnlyKeys, registryFallbackAppKeys };
}
