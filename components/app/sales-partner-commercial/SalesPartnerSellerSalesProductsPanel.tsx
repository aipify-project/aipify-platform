"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LayoutGrid, List } from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { CommercialProductCard } from "@/components/shared/commercial-product-card/CommercialProductCard";
import {
  buildSellerSalesProductsModel,
  type SellerSalesProductRow,
} from "@/lib/sales-partner-commercial-product/seller-sales-products";
import type { ProductCommissionRegisterDraft } from "@/lib/sales-partner-commercial-product/product-commission-register";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import {
  readCommercialProductViewPreference,
  sellerRowToCommercialProductCard,
  writeCommercialProductViewPreference,
  type CommercialProductViewMode,
} from "@/lib/app-commerce/commercial-product-card";

type Props = {
  labels: SalesPartnerCommercialLabels;
  sellerActive: boolean;
  trackingReady: boolean;
  generalReferralToken: string | null;
  referralChannel?: string | null;
  products: Array<{ id: string; draft: ProductCommissionRegisterDraft }>;
  promoteAllowedByProductKey?: Record<string, boolean>;
};

export function SalesPartnerSellerSalesProductsPanel({
  labels,
  sellerActive,
  trackingReady,
  generalReferralToken,
  referralChannel,
  products,
  promoteAllowedByProductKey,
}: Props) {
  const model = useMemo(
    () =>
      buildSellerSalesProductsModel({
        sellerActive,
        trackingReady,
        generalReferralToken,
        referralChannel,
        products,
        promoteAllowedByProductKey,
      }),
    [
      sellerActive,
      trackingReady,
      generalReferralToken,
      referralChannel,
      products,
      promoteAllowedByProductKey,
    ],
  );
  const [copied, setCopied] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<CommercialProductViewMode>("card");
  const [billingInterval, setBillingInterval] = useState<"month" | "year">("month");

  useEffect(() => {
    setViewMode(readCommercialProductViewPreference());
  }, []);

  const filteredRows = useMemo(() => {
    const hasIntervalRows = model.rows.some((row) => row.billingInterval === "month" || row.billingInterval === "year");
    if (!hasIntervalRows) return model.rows;
    return model.rows.filter(
      (row) => row.billingInterval === billingInterval || row.billingInterval === "one_time" || row.billingInterval == null,
    );
  }, [model.rows, billingInterval]);

  const showSellerIntervalToggle = model.rows.some(
    (row) => row.billingInterval === "month" || row.billingInterval === "year",
  );

  function setPreferredView(mode: CommercialProductViewMode) {
    setViewMode(mode);
    writeCommercialProductViewPreference(mode);
  }

  async function copyText(value: string, key: string) {
    try {
      const absolute =
        typeof window !== "undefined" && value.startsWith("/")
          ? `${window.location.origin}${value}`
          : value;
      await navigator.clipboard.writeText(absolute);
      setCopied(key);
    } catch {
      setCopied(null);
    }
  }

  function linkCell(row: SellerSalesProductRow) {
    if (!row.canPromote) {
      return (
        <span className="text-sm text-[color:var(--aipify-text-muted)]">
          {labels.sellerProductsLinkUnavailable}
        </span>
      );
    }
    return (
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="inline-flex min-h-12 items-center rounded-xl border px-3 text-sm font-medium"
          onClick={() => void copyText(row.productLinkPath, row.productId)}
        >
          {labels.sellerProductsCopy}
        </button>
        {copied === row.productId ? (
          <span className="text-xs text-[color:var(--aipify-text-muted)]">
            {labels.sellerProductsCopied}
          </span>
        ) : null}
      </div>
    );
  }

  function commissionCell(row: SellerSalesProductRow) {
    if (row.commissionStatus === "zero") {
      return labels.sellerProductsCommissionZero;
    }
    if (row.commissionStatus === "configured") {
      return row.commissionLabel;
    }
    return labels.sellerProductsValueUnavailable;
  }

  const cardModels = filteredRows.map((row) => {
    const productKey = row.productId.includes("::")
      ? (row.productId.split("::")[0] ?? row.productId)
      : row.productId;
    return sellerRowToCommercialProductCard(
      {
        ...row,
        commissionLabel:
          row.commissionStatus === "zero" ? labels.sellerProductsCommissionZero : row.commissionLabel,
      },
      {
        // Same canonical APP sales detail as customer store; attribution stays on promote link.
        detailHref: `/app/explore?product=${encodeURIComponent(productKey)}`,
        featureLines: [
          labels.productCommissionTriggers[row.earningTrigger] ?? row.earningTrigger,
        ].filter(Boolean),
      },
    );
  });

  return (
    <div className={`${AppLayoutClasses.sectionGap}`} data-seller-products-panel="v2">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold">{labels.sellerProductsTitle}</h1>
          <p className="max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.sellerProductsSubtitle}
          </p>
          <p className="max-w-3xl text-sm text-[color:var(--aipify-text-muted)]">
            {labels.sellerProductsKompisHint}
          </p>
        </div>
        {model.rows.length > 0 ? (
          <div className="flex flex-col items-stretch gap-2 sm:items-end">
          {showSellerIntervalToggle ? (
            <div
              className="inline-flex rounded-xl border border-[#E7E8F7] bg-white p-1"
              role="group"
              aria-label={labels.sellerProductsIntervalLabel}
            >
              {(["month", "year"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`inline-flex min-h-12 items-center rounded-lg px-3 text-sm font-semibold ${
                    billingInterval === value
                      ? "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-600"
                      : "text-[#475569] hover:bg-[#F6F7FF]"
                  }`}
                  aria-pressed={billingInterval === value}
                  onClick={() => setBillingInterval(value)}
                >
                  {value === "month"
                    ? labels.sellerProductsIntervalMonth
                    : labels.sellerProductsIntervalYear}
                </button>
              ))}
            </div>
          ) : null}
          <div
            className="inline-flex rounded-xl border border-[#E7E8F7] bg-white p-1"
            role="group"
            aria-label={labels.sellerProductsViewLabel}
          >
            <button
              type="button"
              className={`inline-flex min-h-12 items-center gap-2 rounded-lg px-3 text-sm font-semibold ${
                viewMode === "card"
                  ? "bg-[#7C3AED] text-white"
                  : "text-[#475569] hover:bg-[#F6F7FF]"
              }`}
              aria-pressed={viewMode === "card"}
              onClick={() => setPreferredView("card")}
            >
              <LayoutGrid className="h-4 w-4" aria-hidden />
              {labels.sellerProductsViewCard}
            </button>
            <button
              type="button"
              className={`inline-flex min-h-12 items-center gap-2 rounded-lg px-3 text-sm font-semibold ${
                viewMode === "list"
                  ? "bg-[#7C3AED] text-white"
                  : "text-[#475569] hover:bg-[#F6F7FF]"
              }`}
              aria-pressed={viewMode === "list"}
              onClick={() => setPreferredView("list")}
            >
              <List className="h-4 w-4" aria-hidden />
              {labels.sellerProductsViewList}
            </button>
          </div>
          </div>
        ) : null}
      </header>

      {model.unavailableReason === "seller_inactive" ? (
        <AipifyStatusBadge kind="needs_attention" label={labels.sellerProductsInactive} />
      ) : null}

      {model.generalReferralToken ? (
        <section className={`${AppLayoutClasses.card} space-y-2`}>
          <h2 className="font-semibold">{labels.sellerProductsGeneralLink}</h2>
          <code className="block break-all text-sm">{model.generalReferralToken}</code>
          <button
            type="button"
            className="inline-flex min-h-12 items-center rounded-xl border px-3 text-sm font-medium"
            onClick={() => void copyText(model.generalReferralToken!, "general")}
          >
            {labels.sellerProductsCopy}
          </button>
        </section>
      ) : null}

      {!model.trackingReady && model.unavailableReason === "integration_unverified" ? (
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.sellerProductsTrackingUnavailable}
        </p>
      ) : null}

      {model.rows.length === 0 ? (
        <section className={`${AppLayoutClasses.card}`}>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.sellerProductsEmpty}
          </p>
        </section>
      ) : viewMode === "card" ? (
        <section
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
          data-seller-products-view="card"
        >
          {cardModels.map((card) => (
            <CommercialProductCard
              key={card.id}
              model={card}
              labels={{
                priceUnavailable: labels.sellerProductsValueUnavailable,
                commissionLabel: labels.sellerProductsColCommission,
                commissionUnavailable: labels.sellerProductsValueUnavailable,
                copyLink: labels.sellerProductsCopy,
                openDetails: labels.sellerProductsOpenDetails,
                copied: labels.sellerProductsCopied,
                sellerBadge: labels.sellerProductsSellerBadge,
              }}
              onCopyLink={(path, id) => void copyText(path, id)}
              copiedId={copied}
            />
          ))}
        </section>
      ) : (
        <section className={`${AppLayoutClasses.card} overflow-x-auto`} data-seller-products-view="list">
          <table className="min-w-full border-collapse text-left text-sm">
            <caption className="sr-only">{labels.sellerProductsTitle}</caption>
            <thead>
              <tr className="border-b border-[color:var(--aipify-border)] text-[color:var(--aipify-text-secondary)]">
                <th scope="col" className="px-3 py-2 font-medium">
                  {labels.sellerProductsColName}
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  {labels.sellerProductsColPrice}
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  {labels.sellerProductsColCommission}
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  {labels.sellerProductsColLink}
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row) => (
                <tr
                  key={row.productId}
                  className="border-t border-[color:var(--aipify-border)] align-top"
                  data-product-id={row.productId}
                >
                  <td className="px-3 py-3">
                    <Link
                      href={
                        row.productId.includes("::")
                          ? `/app/explore?product=${encodeURIComponent(row.productId.split("::")[0] ?? "")}`
                          : "/app/explore"
                      }
                      className="font-semibold text-[color:var(--aipify-text-primary)] hover:underline"
                    >
                      {row.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-[color:var(--aipify-text-muted)]">
                      {labels.productCommissionTriggers[row.earningTrigger] ?? row.earningTrigger}
                    </p>
                  </td>
                  <td className="px-3 py-3 text-[color:var(--aipify-text-secondary)]">
                    {row.referencePriceLabel ?? labels.sellerProductsValueUnavailable}
                  </td>
                  <td className="px-3 py-3">{commissionCell(row)}</td>
                  <td className="px-3 py-3">{linkCell(row)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
