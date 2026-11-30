"use client";

/**
 * Shared illustrative commission split (D03/D04).
 * Graph colors are data visualization — not status dots.
 */

import { Calculator, Check, Package } from "lucide-react";
import {
  formatMoneyMajor,
  type CommissionSplitPreviewOk,
} from "@/lib/sales-partner-commercial-product/commission-split-preview";

export type CommissionSplitPreviewLabels = {
  exampleTitle: string;
  sellerEarns: string;
  companyKeeps: string;
  orderValue: string;
  sellerCommission: string;
  beforeCosts: string;
  sellerLegend: string;
  companyLegend: string;
  productPrice?: string;
  billingKindOneTime?: string;
  billingKindSubscription?: string;
  triggerLabel?: string;
  referenceBasisNote?: string;
};

export type CommissionSplitPreviewProps = {
  locale: string;
  currency: string;
  split: CommissionSplitPreviewOk | null;
  labels: CommissionSplitPreviewLabels;
  /** Product context header (D04). */
  product?: {
    name: string;
    billingKind: "one_time" | "subscription";
    companyKeepLabel: string;
  };
  triggerText?: string | null;
  invalidMessage?: string | null;
  className?: string;
};

export function CommissionSplitPreview({
  locale,
  currency,
  split,
  labels,
  product,
  triggerText,
  invalidMessage,
  className = "",
}: CommissionSplitPreviewProps) {
  if (invalidMessage || !split) {
    return (
      <aside
        className={`rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/50 p-4 text-sm text-[color:var(--aipify-text-secondary)] ${className}`}
        role="status"
      >
        {invalidMessage ?? labels.beforeCosts}
      </aside>
    );
  }

  const sellerMoney = formatMoneyMajor(split.sellerMajor, locale, currency);
  const companyMoney = formatMoneyMajor(split.companyMajor, locale, currency);
  const orderMoney = formatMoneyMajor(split.orderNetMajor, locale, currency);
  const sellerPctLabel = `${split.sellerPercent}%`.replace(/\.0%$/, "%");
  const companyPctLabel = `${split.companyPercent}%`.replace(/\.0%$/, "%");
  const companyTitle = product?.companyKeepLabel ?? labels.companyKeeps;

  return (
    <aside
      className={`rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/45 p-4 sm:p-5 ${className}`}
      aria-label={labels.exampleTitle}
    >
      {product ? (
        <header className="mb-4 flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[color:var(--aipify-companion-purple)]/12 text-[color:var(--aipify-companion-purple)]">
            <Package className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-[color:var(--aipify-text-primary)]">
              {product.name}
            </h3>
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">
              {product.billingKind === "subscription"
                ? labels.billingKindSubscription
                : labels.billingKindOneTime}{" "}
              · {currency}
            </p>
          </div>
        </header>
      ) : (
        <header className="mb-4 flex items-center gap-2">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[color:var(--aipify-companion-purple)]/12 text-[color:var(--aipify-companion-purple)]">
            <Calculator className="h-4 w-4" aria-hidden />
          </span>
          <h3 className="font-semibold text-[color:var(--aipify-text-primary)]">
            {labels.exampleTitle}
          </h3>
        </header>
      )}

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div>
          <p className="text-xs text-[color:var(--aipify-text-muted)]">
            {labels.productPrice ?? labels.orderValue}
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums sm:text-xl">{orderMoney}</p>
        </div>
        <div>
          <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.sellerEarns}</p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-[#16954B] sm:text-xl">
            {sellerMoney}
          </p>
        </div>
        <div>
          <p className="text-xs text-[color:var(--aipify-text-muted)]">{companyTitle}</p>
          <p className="mt-1 text-lg font-semibold tabular-nums sm:text-xl">{companyMoney}</p>
        </div>
      </div>

      <div
        className="mt-4 flex h-9 overflow-hidden rounded-full"
        role="img"
        aria-label={`${labels.sellerLegend} ${sellerPctLabel}, ${labels.companyLegend} ${companyPctLabel}`}
      >
        <div
          className="flex items-center justify-center bg-[#16954B] text-xs font-semibold text-white"
          style={{ width: `${Math.max(split.sellerPercent, 0)}%` }}
        >
          {split.sellerPercent >= 12 ? sellerPctLabel : null}
        </div>
        <div
          className="flex items-center justify-center bg-[color:var(--aipify-companion-purple)] text-xs font-semibold text-white"
          style={{ width: `${Math.max(split.companyPercent, 0)}%` }}
        >
          {split.companyPercent >= 12 ? companyPctLabel : null}
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-4 text-xs text-[color:var(--aipify-text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#16954B]" aria-hidden />
          {labels.sellerLegend}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full bg-[color:var(--aipify-companion-purple)]"
            aria-hidden
          />
          {labels.companyLegend}
        </span>
      </div>

      {!product ? (
        <dl className="mt-4 space-y-1.5 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-[color:var(--aipify-text-secondary)]">{labels.orderValue}</dt>
            <dd className="font-medium tabular-nums">{orderMoney}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[color:var(--aipify-text-secondary)]">{labels.sellerCommission}</dt>
            <dd className="font-medium tabular-nums text-[#16954B]">{sellerMoney}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[color:var(--aipify-text-secondary)]">{labels.companyKeeps}</dt>
            <dd className="font-semibold tabular-nums">{companyMoney}</dd>
          </div>
        </dl>
      ) : null}

      {triggerText ? (
        <p className="mt-4 flex items-start gap-2 border-t border-[color:var(--aipify-border)] pt-3 text-sm text-[color:var(--aipify-text-secondary)]">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#16954B]" aria-hidden />
          <span>{triggerText}</span>
        </p>
      ) : null}

      <p className="mt-3 text-xs text-[color:var(--aipify-text-muted)]">
        {labels.referenceBasisNote ?? labels.beforeCosts}
      </p>
    </aside>
  );
}
