import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { AipifyIconTile } from "@/components/ui/aipify-icon";
import { AIPIFY_PRODUCT_ICONS } from "@/lib/design/icons/product-icons";
import { ProductStoreDetails } from "@/components/app/catalog/ProductStoreDetails";
import { ProductStoreScrollTarget } from "@/components/app/catalog/ProductStoreScrollTarget";
import { CustomerProductCatalog } from "@/components/app/catalog/CustomerProductCatalog";
import { AppHubShell } from "@/components/app/hubs/AppHubShell";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { hubCommon } from "@/lib/app-portal/hubs/hub-copy";
import {
  formatHubContextLine,
  resolveHubWorkspaceContext,
} from "@/lib/app-portal/hubs/resolve-workspace-context";
import { applyApprovedStorePresentation } from "@/lib/app-portal/customer-catalog/approved-presentation";
import { resolveCustomerCatalogAgainstCoreApp } from "@/lib/app-portal/customer-catalog/core-app-channel-filter";
import { catalogHref, getStoreProductTab } from "@/lib/app-portal/customer-catalog/presentation";
import { resolveCatalogProductTitle } from "@/lib/app-portal/customer-catalog/resolve-product-copy";
import { loadAppSoftwareCatalog } from "@/lib/product-catalog/load-app-software-catalog";
import type { AppSoftwareCatalogLoad } from "@/lib/product-catalog/load-app-software-catalog";
import { buildCustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import {
  buildCustomerCatalog,
  catalogHasBothIntervals,
  selectCatalogProducts,
  type CatalogInterval,
} from "@/lib/app-portal/customer-catalog/model";
import { isAppCommerceCheckoutEnabled } from "@/lib/app-commerce/checkout-policy";
import { loadAppCommerceCatalog } from "@/lib/app-commerce/load-catalog";
import { toBillingCatalogPayload } from "@/lib/app-commerce/published-catalog";
import { getCustomerBillingCenter } from "@/lib/commercial-packages/client";
import { loadSubscriptionProductReads } from "@/lib/commercial-packages/load-kompis-product-access";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type ExplorePageProps = {
  searchParams: Promise<{
    category?: string | string[];
    interval?: string | string[];
    features?: string | string[];
    tab?: string | string[];
    /** Alias for features — focuses Design Pack / other catalog product info. */
    product?: string | string[];
    /** Seller catalog context — shared product presentation without purchase CTAs. */
    view?: string | string[];
  }>;
};

export default async function ExploreProductsPage({ searchParams }: ExplorePageProps) {
  const params = await searchParams;
  const focus = params.product ?? params.features;
  const focusedProductId = typeof focus === "string" && /^[a-z0-9_-]{1,64}$/i.test(focus) ? focus : null;
  const sellerView = params.view === "seller";
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure", "customerCatalog"]);
  const t = createTranslator(dict);
  const common = hubCommon(t);
  const labels = buildCustomerCatalogLabels(t);
  const [ctx, productReads] = await Promise.all([
    resolveHubWorkspaceContext(),
    loadSubscriptionProductReads(),
  ]);

  let billing: unknown = null;
  let billingUnavailable = false;
  let commerceCheckoutEnabled = false;
  let storefront: AppSoftwareCatalogLoad | null = null;
  try {
    const supabase = await createClient();
    const [billingResult, storeResult] = await Promise.allSettled([
      getCustomerBillingCenter(supabase),
      loadAppSoftwareCatalog(locale, { supabase, productReads }),
    ]);
    billing = billingResult.status === "fulfilled" ? billingResult.value : null;
    storefront = storeResult.status === "fulfilled" ? storeResult.value : null;
    const commerceCatalog = await loadAppCommerceCatalog({ supabase, billing });
    commerceCheckoutEnabled = isAppCommerceCheckoutEnabled() && commerceCatalog.checkoutEnabled;
    if (commerceCatalog.products.length > 0) {
      billing = {
        ...(billing && typeof billing === "object" ? billing : {}),
        ...toBillingCatalogPayload(commerceCatalog),
      };
    }
    // Invoice/RPC billing center failure must not blank sealed catalog prices.
    // Only mark unavailable when we have neither billing center nor commerce products.
    billingUnavailable =
      billingResult.status === "rejected" && commerceCatalog.products.length === 0;
  } catch {
    billingUnavailable = true;
  }

  const sealedCatalog = buildCustomerCatalog({
    billing,
    access: productReads.access,
    license: productReads.license,
    billingUnavailable,
    commerceCheckoutEnabled,
  });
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
  // Core APP channel is authoritative when RPC answered — sealed cards are fallback only.
  const catalog = resolveCustomerCatalogAgainstCoreApp({
    catalog: sealedCatalog,
    coreChannelApplied: storefront?.coreChannelApplied === true,
    coreAppProducts: storefront?.products ?? [],
    entitledProductKeys,
  });
  if (storefront?.coreChannelApplied) {
    catalog.products = catalog.products.map((product) =>
      applyApprovedStorePresentation(product, storefront.products, locale),
    );
  }
  const activeCategory = catalog.categories.find((category) => category.id === params.category)?.id ?? "all";
  const products = selectCatalogProducts(catalog, activeCategory);
  const focusedProduct = catalog.products.find((product) => product.id === focusedProductId);
  const title = focusedProduct ? resolveCatalogProductTitle(focusedProduct, labels) : labels.title;
  const tab = getStoreProductTab(params.tab);
  const showIntervalToggle = catalogHasBothIntervals(products);
  const interval: CatalogInterval | null = (showIntervalToggle || focusedProduct)
    ? params.interval === "year" ? "year" : params.interval === "month" || showIntervalToggle ? "month" : null
    : null;

  return (
    <AppHubShell
      breadcrumbLabel={common.breadcrumb}
      breadcrumb={[
        { label: common.home, href: FOUNDATION_NAV_BINDINGS.appHome },
        { label: labels.title, ...(focusedProduct ? { href: catalogHref({ category: activeCategory, interval }) } : {}) },
        ...(focusedProduct ? [{ label: title }] : []),
      ]}
      eyebrow={labels.eyebrow}
      title={title}
      titleIcon={focusedProduct ? undefined : <AipifyIconTile icon={AIPIFY_PRODUCT_ICONS["product.store"]} size={24} />}
      description={focusedProduct ? "" : labels.description}
      contextLabel={formatHubContextLine(common, ctx)}
    >
      <div className={AppLayoutClasses.pageWidth}>
        <div className="mb-4 flex justify-end">
          <HomeKompisHelpButton
            label={t("customerApp.portalStructure.knowledge.askCompanion")}
            query={`${t("customerApp.portalStructure.knowledge.askCompanion")}: ${title}`}
          />
        </div>
        {focusedProduct ? (
          <>
            <ProductStoreScrollTarget tab={tab} />
            <ProductStoreDetails
              product={focusedProduct}
              category={activeCategory}
              interval={interval}
              tab={tab}
              labels={labels}
              locale={locale}
              licenseStatus={productReads.license.licenseStatus}
              sellerView={sellerView}
            />
          </>
        ) : <CustomerProductCatalog
          labels={labels}
          locale={locale}
          categories={catalog.categories}
          products={products}
          activeCategory={activeCategory}
          interval={interval}
          showIntervalToggle={showIntervalToggle}
          billingUnavailable={catalog.billingUnavailable}
          licenseStatus={productReads.license.licenseStatus}
        />}
      </div>
    </AppHubShell>
  );
}
