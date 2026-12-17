"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { AipifyIcon, AipifyIconTile } from "@/components/ui/aipify-icon";
import {
  buildSellerSalesProductsModel,
  type SellerSalesProductRow,
} from "@/lib/sales-partner-commercial-product/seller-sales-products";
import type { ProductCommissionRegisterDraft } from "@/lib/sales-partner-commercial-product/product-commission-register";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { resolveAipifyProductIcon } from "@/lib/design/icons/product-icons";
import { AIPIFY_APP_ICONS } from "@/lib/design/icons/app-icons";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";

type Props = {
  labels: SalesPartnerCommercialLabels;
  sellerActive: boolean;
  trackingReady: boolean;
  generalReferralToken: string | null;
  referralChannel?: string | null;
  products: Array<{ id: string; draft: ProductCommissionRegisterDraft }>;
  promoteAllowedByProductKey?: Record<string, boolean>;
};

const SELLER_FAMILY_ICON: Record<string, string> = {
  kompis_web: "product.kompis_web",
  website_kompis: "product.kompis_web",
  kompis_bedrift: "product.kompis_business",
  sales_partner: "product.sales_partner",
  sales_partner_commercial: "product.sales_partner",
  design_pack: "product.design_pack",
  aipify_design_pack: "product.design_pack",
  aipify_booking: "product.booking",
  aipify_rental: "product.rental",
  aipify_storage: "product.storage",
  faq_space_pack: "product.faq_space",
  product_space_pack: "product.product_space",
  kompis_web_extra_domain: "product.extra_domain",
  extra_domain: "product.extra_domain",
  kompis_bedrift_extra_employee: "product.extra_employee",
  extra_employee: "product.extra_employee",
};

function sellerDetailHref(productKey: string): string {
  return `/app/explore?product=${encodeURIComponent(productKey)}&view=seller`;
}

function familyTitle(
  productKey: string,
  rows: SellerSalesProductRow[],
): string {
  const first = rows[0]?.name?.split("—")[0]?.split("-")[0]?.trim();
  if (first && first.length > 2) return first;
  return productKey.replace(/_/g, " ");
}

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
  const [billingInterval, setBillingInterval] = useState<"month" | "year">("month");

  const filteredRows = useMemo(() => {
    const hasIntervalRows = model.rows.some(
      (row) => row.billingInterval === "month" || row.billingInterval === "year",
    );
    if (!hasIntervalRows) return model.rows;
    return model.rows.filter(
      (row) =>
        row.billingInterval === billingInterval ||
        row.billingInterval === "one_time" ||
        row.billingInterval == null,
    );
  }, [model.rows, billingInterval]);

  const familyGroups = useMemo(() => {
    const map = new Map<string, SellerSalesProductRow[]>();
    for (const row of filteredRows) {
      const list = map.get(row.productKey) ?? [];
      list.push(row);
      map.set(row.productKey, list);
    }
    return [...map.entries()];
  }, [filteredRows]);

  const showSellerIntervalToggle = model.rows.some(
    (row) => row.billingInterval === "month" || row.billingInterval === "year",
  );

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
    if (!model.trackingReady) {
      return labels.sellerProductsCommissionDataUnavailable;
    }
    if (row.commissionStatus === "zero") {
      return labels.sellerProductsCommissionZero;
    }
    if (row.commissionStatus === "configured") {
      return row.commissionLabel;
    }
    return labels.sellerProductsValueUnavailable;
  }

  return (
    <div className={`${AppLayoutClasses.sectionGap}`} data-seller-products-panel="compact-v1">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold text-[color:var(--aipify-text-primary)]">
            {labels.sellerProductsTitle}
          </h1>
          <p className="max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.sellerProductsSubtitle}
          </p>
          <p className="max-w-3xl text-sm text-[color:var(--aipify-text-muted)]">
            {labels.sellerProductsKompisHint}
          </p>
        </div>
        {showSellerIntervalToggle && model.rows.length > 0 ? (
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
      ) : (
        <div className="space-y-6" data-seller-products-view="compact-list">
          {familyGroups.map(([productKey, rows]) => {
            const icon = resolveAipifyProductIcon(
              SELLER_FAMILY_ICON[productKey] ?? "product.generic",
            );
            return (
              <section key={productKey} className="space-y-3" data-seller-family={productKey}>
                <div className="flex items-center gap-3">
                  <AipifyIconTile icon={icon} size={20} variant="compact" />
                  <h2 className="text-lg font-semibold text-[#7C3AED]">
                    {familyTitle(productKey, rows)}
                  </h2>
                </div>
                {/* Mobile: stacked fields. Desktop: aligned four-column rows. */}
                <div className="space-y-3 md:hidden">
                  {rows.map((row) => (
                    <article
                      key={row.productId}
                      className={`${AppLayoutClasses.card} space-y-3`}
                      data-product-id={row.productId}
                    >
                      <div className="flex items-start gap-3">
                        {row.thumbnailUrl ? (
                          // Canonical Core/registry visual only — never local product art.
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={row.thumbnailUrl}
                            alt=""
                            className="h-12 w-12 shrink-0 rounded-lg border border-[color:var(--aipify-border)] object-cover bg-white"
                          />
                        ) : (
                          <AipifyIconTile icon={icon} size={20} variant="compact" />
                        )}
                        <div className="min-w-0">
                          <Link
                            href={sellerDetailHref(row.productKey)}
                            className="font-semibold text-[color:var(--aipify-text-primary)] hover:underline"
                          >
                            {row.name}
                          </Link>
                          {row.billingInterval === "one_time" ? (
                            <p className="mt-0.5 text-xs font-medium text-[#7C3AED]">
                              {labels.sellerProductsOneTime}
                            </p>
                          ) : (
                            <p className="mt-0.5 text-xs text-[color:var(--aipify-text-muted)]">
                              <span className="sr-only">{labels.sellerProductsCommissionTerms}: </span>
                              {labels.productCommissionTriggers[row.earningTrigger] ??
                                row.earningTrigger}
                            </p>
                          )}
                        </div>
                      </div>
                      <dl className="grid grid-cols-1 gap-2 text-sm">
                        <div>
                          <dt className="text-[color:var(--aipify-text-muted)]">
                            {labels.sellerProductsColPrice}
                          </dt>
                          <dd>
                            {row.referencePriceLabel ?? labels.sellerProductsValueUnavailable}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[color:var(--aipify-text-muted)]">
                            {labels.sellerProductsColCommission}
                          </dt>
                          <dd>{commissionCell(row)}</dd>
                        </div>
                        <div>
                          <dt className="text-[color:var(--aipify-text-muted)]">
                            {labels.sellerProductsColLink}
                          </dt>
                          <dd>{linkCell(row)}</dd>
                        </div>
                      </dl>
                    </article>
                  ))}
                </div>
                <div className={`${AppLayoutClasses.card} hidden overflow-x-auto md:block`}>
                  <table className="min-w-full border-collapse text-left text-sm">
                    <caption className="sr-only">{familyTitle(productKey, rows)}</caption>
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
                      {rows.map((row) => (
                        <tr
                          key={row.productId}
                          className="border-t border-[color:var(--aipify-border)] align-top"
                          data-product-id={row.productId}
                        >
                          <td className="px-3 py-3">
                            <div className="flex items-start gap-3">
                              {row.thumbnailUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={row.thumbnailUrl}
                                  alt=""
                                  className="h-10 w-10 shrink-0 rounded-lg border border-[color:var(--aipify-border)] object-cover bg-white"
                                />
                              ) : null}
                              <div className="min-w-0">
                                <Link
                                  href={sellerDetailHref(row.productKey)}
                                  className="font-semibold text-[color:var(--aipify-text-primary)] hover:underline"
                                >
                                  {row.name}
                                </Link>
                                {row.billingInterval === "one_time" ? (
                                  <p className="mt-0.5 text-xs font-medium text-[#7C3AED]">
                                    {labels.sellerProductsOneTime}
                                  </p>
                                ) : (
                                  <p className="mt-0.5 text-xs text-[color:var(--aipify-text-muted)]">
                                    <span className="sr-only">
                                      {labels.sellerProductsCommissionTerms}:{" "}
                                    </span>
                                    {labels.productCommissionTriggers[row.earningTrigger] ??
                                      row.earningTrigger}
                                  </p>
                                )}
                              </div>
                            </div>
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
                </div>
              </section>
            );
          })}
        </div>
      )}

      <p className="text-sm text-[color:var(--aipify-text-muted)]">
        <Link
          href={FOUNDATION_NAV_BINDINGS.salesPartnerAcademy}
          className="inline-flex items-center gap-1 font-medium text-[#7C3AED] hover:underline"
        >
          <AipifyIcon icon={AIPIFY_APP_ICONS["nav.knowledge"]} size={16} />
          {labels.sellerProductsAcademyHint}
        </Link>
      </p>
    </div>
  );
}
