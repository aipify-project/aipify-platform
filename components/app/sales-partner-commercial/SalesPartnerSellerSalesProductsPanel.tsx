"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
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
          className="rounded-xl border px-3 py-1.5 text-sm"
          onClick={() => void copyText(row.productLinkPath, row.productId)}
        >
          {labels.sellerProductsCopy}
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
        <section className={`${AppLayoutClasses.card} overflow-x-auto`}>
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
              {model.rows.map((row) => (
                <tr
                  key={row.productId}
                  className="border-t border-[color:var(--aipify-border)] align-top"
                  data-product-id={row.productId}
                >
                  <td className="px-3 py-3">
                    <Link
                      href={`/app/sales-partner/products`}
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
                  <td className="px-3 py-3">
                    {row.commissionConfigured
                      ? row.commissionLabel
                      : labels.sellerProductsValueUnavailable}
                  </td>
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
