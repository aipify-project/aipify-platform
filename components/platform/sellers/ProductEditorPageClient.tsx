"use client";

import { useEffect, useMemo, useState } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { CertifiedSellersActionPanel } from "@/components/platform/sellers/CertifiedSellersActionPanel";
import type { SellersActionLabels } from "@/components/platform/sellers/CertifiedSellersActionPanel";
import type { ProductShopifyEditorLabels } from "@/components/platform/sellers/ProductShopifyEditor";
import {
  parseSellersOverview,
  type SellersOverview,
  type SellersProductRow,
} from "@/lib/certified-sales-partner/platform-sellers-view";
import {
  applyAuthoritativeCorePricing,
  buildUnifiedCatalog,
  type ProductVariantDefinition,
} from "@/lib/product-catalog";
import {
  coerceProductContentLocale,
  listProductContentLocaleIds,
} from "@/lib/product-catalog/locale-media-core";

export function ProductEditorPageClient({
  mode,
  productKey,
  locale,
  actionLabels,
  editorLabels,
  notReadyTitle,
  notReadyBody,
  contentLocales,
}: {
  mode: "create" | "edit";
  productKey: string | null;
  locale: string;
  actionLabels: SellersActionLabels;
  editorLabels: ProductShopifyEditorLabels;
  notReadyTitle: string;
  notReadyBody: string;
  /** GLC dynamic locales — when omitted, uses listProductContentLocaleIds(). */
  contentLocales?: readonly string[];
}) {
  const [overview, setOverview] = useState<SellersOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/platform/sellers/products", { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        setError(notReadyTitle);
        setOverview(null);
        return;
      }
      if (!res.ok) {
        setError(notReadyBody);
        setOverview(null);
        return;
      }
      const json = await res.json();
      setOverview(parseSellersOverview(json));
    } catch {
      setError(notReadyBody);
      setOverview(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount load
  }, []);

  const resolvedContentLocales =
    contentLocales && contentLocales.length > 0
      ? contentLocales
      : listProductContentLocaleIds();
  const catalogLocale = coerceProductContentLocale(locale) as
    | "en"
    | "no"
    | "sv"
    | "da"
    | "pl"
    | "uk"
    | "es";

  const selected = useMemo(() => {
    if (mode !== "edit" || !productKey || !overview) return null;
    const listFromCore = overview.products !== null;
    const base = buildUnifiedCatalog({
      locale: catalogLocale,
      coreProducts: listFromCore
        ? (overview.products ?? []).map((p: SellersProductRow) => ({
            id: p.id,
            productKey: p.productKey,
            title: p.title || null,
            currency: p.currency,
            fixedCommissionAmount: p.fixedCommissionAmount,
            published: p.published,
            publishSale: p.publishSale,
            publishApp: p.publishApp,
            productType: p.productType,
            categoryId: p.categoryId,
            dependsOnProductKeys: p.dependsOnProductKeys,
            updatedAt: p.updatedAt,
          }))
        : null,
      coreChannelApplied: listFromCore,
    });
    const catalog =
      overview.coreVariantsResolved && overview.coreVariantsByKey
        ? applyAuthoritativeCorePricing({
            products: base,
            coreVariantsByKey: overview.coreVariantsByKey as Record<
              string,
              ProductVariantDefinition[]
            >,
            coreVariantsResolved: true,
            stripCommission: false,
          })
        : base;
    return catalog.find((p) => p.productKey === productKey) ?? null;
  }, [catalogLocale, mode, overview, productKey]);

  const coreRow =
    mode === "edit" && productKey && overview?.products
      ? overview.products.find((p) => p.productKey === productKey) ?? null
      : null;

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <AipifyLoader centered />
      </div>
    );
  }

  if (error && !overview) {
    return (
      <div className="rounded-2xl border border-[color:var(--aipify-border)] bg-white p-6">
        <h1 className="text-lg font-semibold">{notReadyTitle}</h1>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{error}</p>
      </div>
    );
  }

  if (mode === "edit" && productKey && !selected && overview) {
    return (
      <div className="rounded-2xl border border-[color:var(--aipify-border)] bg-white p-6">
        <h1 className="text-lg font-semibold">{editorLabels.editHeading}</h1>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
          {productKey}
        </p>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{notReadyBody}</p>
      </div>
    );
  }

  return (
    <CertifiedSellersActionPanel
      key={`${mode}:${productKey ?? "new"}`}
      section="products"
      labels={actionLabels}
      editorLabels={editorLabels}
      standaloneEditor
      editorMode={mode}
      selectedProductKey={mode === "edit" ? productKey : null}
      selectedTitle={selected?.title ?? null}
      selectedCurrency={
        selected?.commission.kind === "fixed" ? selected.commission.currency : null
      }
      selectedCommission={
        selected?.commission.kind === "fixed" ? selected.commission.amount : null
      }
      selectedPublishSale={
        coreRow?.publishSale ?? (selected ? selected.sale.visibleInStore : null)
      }
      selectedPublishApp={coreRow?.publishApp ?? null}
      selectedMasterActive={coreRow?.masterActive ?? null}
      selectedLogoSrc={selected?.logoSrc ?? null}
      selectedHeroImagePath={selected?.heroImagePath ?? null}
      selectedCategory={selected?.storeCategoryId ?? selected?.category ?? null}
      selectedProductType={selected?.productType ?? null}
      selectedCatalogProduct={selected}
      selectedCoreProductId={coreRow?.id ?? selected?.coreProductId ?? null}
      selectedTitleFromCore={coreRow?.title ?? null}
      channelSchemaAvailable={overview?.products !== null}
      previewLocale={catalogLocale}
      contentLocales={resolvedContentLocales}
      dependencyCandidates={(overview?.products ?? []).map((p) => p.productKey)}
      onSuccess={() => void load()}
    />
  );
}
