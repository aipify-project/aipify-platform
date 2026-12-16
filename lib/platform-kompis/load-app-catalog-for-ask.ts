/**
 * APP Kompis catalog read — same Agent 1 / explore Product Store path.
 * Never invents a parallel catalog. Soft-fails with explicit unavailable flags.
 * Server ask path only — do not import from client components.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { getCustomerBillingCenter } from "@/lib/commercial-packages/client";
import { loadSubscriptionProductReads } from "@/lib/commercial-packages/load-kompis-product-access";
import {
  buildCustomerCatalog,
  type CatalogProduct,
  type CustomerCatalog,
} from "@/lib/app-portal/customer-catalog/model";
import { buildCustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import { resolveCatalogProductTitle } from "@/lib/app-portal/customer-catalog/resolve-product-copy";
import { resolveAppStoreProductIconId } from "@/lib/app-portal/customer-catalog/product-card-icons";
import { isAppCommerceCheckoutEnabled } from "@/lib/app-commerce/checkout-policy";
import { loadAppCommerceCatalog } from "@/lib/app-commerce/load-catalog";
import { toBillingCatalogPayload } from "@/lib/app-commerce/published-catalog";
import type { Translator } from "@/lib/i18n/translate";
import type { ProductCatalogLocaleCode } from "@/lib/product-catalog";
import { loadAppSoftwareCatalog } from "@/lib/product-catalog/load-app-software-catalog";
import { applyApprovedStorePresentation } from "@/lib/app-portal/customer-catalog/approved-presentation";
import { resolveCustomerCatalogAgainstCoreApp } from "@/lib/app-portal/customer-catalog/core-app-channel-filter";
import { withAsyncTimeout } from "@/lib/core/async-with-timeout";

/**
 * Keep Core catalog reads inside the APP Kompis client ask budget (45s).
 * Prefer finishing a real Product Store read over a fast empty soft-fail —
 * explore and Kompis must share the same ownership evidence.
 */
export const KOMPIS_CATALOG_LOOKUP_TIMEOUT_MS = 20_000;

export type KompisCatalogProductCard = {
  id: string;
  title: string;
  href: string | null;
  iconId: string;
  state: CatalogProduct["state"];
  lifetime: boolean;
  checkoutEnabled: boolean;
  priceLabel: string | null;
};

export type KompisAppCatalogRead = {
  catalog: CustomerCatalog;
  billingUnavailable: boolean;
  accessUnavailable: boolean;
  planName: string | null;
  cards: KompisCatalogProductCard[];
};

function formatPriceLabel(product: CatalogProduct, locale: string): string | null {
  if (!product.prices.length) return null;
  const month = product.prices.find((p) => p.interval === "month");
  const year = product.prices.find((p) => p.interval === "year");
  const one = product.prices.find((p) => p.interval === "one_time");
  const pick = month ?? year ?? one;
  if (!pick) return null;
  try {
    const amount = new Intl.NumberFormat(locale === "en" ? "en-GB" : locale, {
      style: "currency",
      currency: pick.currency,
      maximumFractionDigits: 0,
    }).format(pick.amount);
    if (pick.interval === "month") {
      return locale === "no" || locale === "nb"
        ? `${amount}/mnd`
        : locale === "sv"
          ? `${amount}/mån`
          : locale === "da"
            ? `${amount}/md.`
            : `${amount}/month`;
    }
    if (pick.interval === "year") {
      return locale === "no" || locale === "nb" || locale === "sv" || locale === "da"
        ? `${amount}/år`
        : `${amount}/year`;
    }
    return amount;
  } catch {
    return null;
  }
}

/**
 * Authoritative Product Store catalog for APP Kompis asks.
 * Mirrors `/app/explore` — Agent 1 sealed families + Core billing/access.
 */
export async function loadAppCatalogForKompisAsk(input: {
  supabase: SupabaseClient;
  t: Translator;
  locale: string;
}): Promise<KompisAppCatalogRead> {
  try {
    return await withAsyncTimeout(
      loadAppCatalogForKompisAskUnbounded(input),
      KOMPIS_CATALOG_LOOKUP_TIMEOUT_MS,
      "kompis_app_catalog",
    );
  } catch {
    // Soft-fail: never hang the ask. Callers treat empty + unavailable as unverified Core.
    return {
      catalog: buildCustomerCatalog({
        billing: null,
        access: {
          webKind: "unavailable",
          webPlan: null,
          bedrift: "unknown",
          salesPartnerCommercial: "unknown",
          salesPartnerCapacity: {
            used: null,
            max: null,
            state: "unknown",
            status: null,
            licenseLevelKey: null,
          },
        },
        license: { planName: null, licenseStatus: null },
        billingUnavailable: true,
        commerceCheckoutEnabled: false,
      }),
      billingUnavailable: true,
      accessUnavailable: true,
      planName: null,
      cards: [],
    };
  }
}

async function loadAppCatalogForKompisAskUnbounded(input: {
  supabase: SupabaseClient;
  t: Translator;
  locale: string;
}): Promise<KompisAppCatalogRead> {
  const locale = (input.locale || "en") as ProductCatalogLocaleCode;
  const labels = buildCustomerCatalogLabels(input.t);
  const productReads = await loadSubscriptionProductReads();

  let billing: unknown = null;
  let billingUnavailable = false;
  let commerceCheckoutEnabled = false;
  let storefront: Awaited<ReturnType<typeof loadAppSoftwareCatalog>> | null = null;

  try {
    const [billingResult, storeResult] = await Promise.allSettled([
      getCustomerBillingCenter(input.supabase),
      loadAppSoftwareCatalog(locale, {
        supabase: input.supabase,
        productReads,
      }),
    ]);
    billing = billingResult.status === "fulfilled" ? billingResult.value : null;
    storefront = storeResult.status === "fulfilled" ? storeResult.value : null;

    const commerceCatalog = await loadAppCommerceCatalog({
      supabase: input.supabase,
      billing,
    });
    commerceCheckoutEnabled = isAppCommerceCheckoutEnabled() && commerceCatalog.checkoutEnabled;
    if (commerceCatalog.products.length > 0) {
      billing = {
        ...(billing && typeof billing === "object" ? billing : {}),
        ...toBillingCatalogPayload(commerceCatalog),
      };
    }
    // Match Product Store: invoice RPC failure must not blank sealed catalog prices.
    billingUnavailable =
      billingResult.status === "rejected" && commerceCatalog.products.length === 0;
  } catch {
    billingUnavailable = true;
  }

  const accessUnavailable =
    productReads.access.webKind === "unavailable" &&
    productReads.access.bedrift === "unknown" &&
    productReads.access.salesPartnerCommercial === "unknown";

  const sealedCatalog = buildCustomerCatalog({
    billing,
    access: productReads.access,
    license: productReads.license,
    billingUnavailable,
    commerceCheckoutEnabled,
  });

  // Same Agent 1 Core APP channel authority as `/app/explore` — no parallel catalog.
  // Keys must match catalogProductIdToCoreKey (sales_partner → sales_partner_commercial).
  const entitledProductKeys = new Set<string>(storefront?.activeProductKeys ?? []);
  if (
    productReads.access.webKind === "known_plan" ||
    productReads.access.webKind === "unknown_plan"
  ) {
    entitledProductKeys.add("kompis_web");
  }
  if (productReads.access.bedrift === "licensed") {
    entitledProductKeys.add("kompis_bedrift");
  }
  if (productReads.access.salesPartnerCommercial === "licensed") {
    entitledProductKeys.add("sales_partner_commercial");
    entitledProductKeys.add("sales_partner");
  }

  const catalog = resolveCustomerCatalogAgainstCoreApp({
    catalog: sealedCatalog,
    coreChannelApplied: storefront?.coreChannelApplied === true,
    coreAppProducts: storefront?.products ?? [],
    entitledProductKeys,
  });

  if (storefront?.coreChannelApplied) {
    catalog.products = catalog.products.map((product) =>
      applyApprovedStorePresentation(product, storefront!.products, locale),
    );
  }

  const cards: KompisCatalogProductCard[] = catalog.products.map((product) => {
    const title = resolveCatalogProductTitle(product, labels);
    return {
      id: product.id,
      title,
      href: product.openHref,
      iconId: resolveAppStoreProductIconId(product),
      state: product.state,
      lifetime: product.lifetime,
      checkoutEnabled: product.checkoutEnabled,
      priceLabel: formatPriceLabel(product, locale),
    };
  });

  return {
    catalog,
    billingUnavailable,
    accessUnavailable,
    planName: productReads.license.planName,
    cards,
  };
}
