"use client";

import { useMemo, useState } from "react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import {
  buildSellerSalesProductsModel,
  type SellerSalesProductRow,
} from "@/lib/sales-partner-commercial-product/seller-sales-products";
import type { ProductCommissionRegisterDraft } from "@/lib/sales-partner-commercial-product/product-commission-register";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type Props = {
  labels: SalesPartnerCommercialLabels;
  sellerActive: boolean;
  trackingReady: boolean;
  generalReferralToken: string | null;
  products: Array<{ id: string; draft: ProductCommissionRegisterDraft }>;
};

export function SalesPartnerSellerSalesProductsPanel({
  labels,
  sellerActive,
  trackingReady,
  generalReferralToken,
  products,
}: Props) {
  const model = useMemo(
    () =>
      buildSellerSalesProductsModel({
        sellerActive,
        trackingReady,
        generalReferralToken,
        products,
      }),
    [sellerActive, trackingReady, generalReferralToken, products],
  );
  const [copied, setCopied] = useState<string | null>(null);

  async function copyText(value: string, key: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
    } catch {
      setCopied(null);
    }
  }

  function rowActions(row: SellerSalesProductRow) {
    return (
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-xl border px-3 py-1.5 text-sm"
          onClick={() => void copyText(row.productLinkPath, row.productId)}
          disabled={!row.canPromote}
        >
          {labels.sellerProductsCopy}
        </button>
        <button
          type="button"
          className="inline-flex min-h-10 items-center justify-center rounded-[10px] bg-[var(--app-primary)] px-3 text-sm font-medium text-white shadow-sm disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          disabled={!row.canPromote}
        >
          {labels.sellerProductsPromote}
        </button>
        {copied === row.productId ? (
          <span className="text-xs text-[color:var(--aipify-text-muted)]">✓</span>
        ) : null}
      </div>
    );
  }

  return (
    <div className={`${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">{labels.sellerProductsTitle}</h1>
        <p className="max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.sellerProductsSubtitle}
        </p>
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
            className="rounded-xl border px-3 py-1.5 text-sm"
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
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[color:var(--aipify-border)] bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[color:var(--aipify-border)] bg-[var(--app-soft-surface,#F7F6F3)] text-[color:var(--aipify-text-secondary)]">
              <tr>
                <th className="px-4 py-3 font-medium">{labels.sellerProductsColName}</th>
                <th className="px-4 py-3 font-medium">{labels.sellerProductsColPrice}</th>
                <th className="px-4 py-3 font-medium">{labels.sellerProductsColCommission}</th>
                <th className="px-4 py-3 font-medium">{labels.sellerProductsColLink}</th>
              </tr>
            </thead>
            <tbody>
              {model.rows.map((row) => (
                <tr key={row.productId} className="border-b border-[color:var(--aipify-border)] last:border-0">
                  <td className="px-4 py-3 align-top font-medium text-[color:var(--aipify-text-primary)]">
                    {row.name}
                  </td>
                  <td className="px-4 py-3 align-top text-[color:var(--aipify-text-secondary)]">
                    {row.referencePriceLabel ?? "—"}
                  </td>
                  <td className="px-4 py-3 align-top">
                    <div>{row.commissionLabel}</div>
                    <div className="text-xs text-[color:var(--aipify-text-muted)]">
                      {labels.productCommissionTriggers[row.earningTrigger] ?? row.earningTrigger}
                    </div>
                  </td>
                  <td className="px-4 py-3 align-top">{rowActions(row)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
