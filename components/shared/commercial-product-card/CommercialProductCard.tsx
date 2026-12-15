"use client";

import Image from "next/image";
import Link from "next/link";
import { Copy, ExternalLink, Package } from "lucide-react";
import type { CommercialProductCardModel } from "@/lib/app-commerce/commercial-product-card";
import { AppPremiumShell } from "@/lib/design/app-premium-shell";

export type CommercialProductCardLabels = {
  priceUnavailable: string;
  commissionLabel: string;
  commissionUnavailable: string;
  copyLink: string;
  openDetails: string;
  copied: string;
  sellerBadge?: string;
};

type Props = {
  model: CommercialProductCardModel;
  labels: CommercialProductCardLabels;
  onCopyLink?: (path: string, id: string) => void;
  copiedId?: string | null;
};

const actionClass = `inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold ${AppPremiumShell.focusRing}`;
const primaryClass = `${actionClass} bg-[#7C3AED] text-white hover:bg-[#6D28D9]`;
const secondaryClass = `${actionClass} border border-[#E7E8F7] bg-white text-[#172033] hover:bg-[#F6F7FF]`;

/**
 * Shared elegant product card shell for APP store + seller sales products.
 * Same visual family as AppProductStoreCard / PremiumProductCatalogCard:
 * lilac/white, prominent price, aligned CTA — Lucide icons only.
 */
export function CommercialProductCard({ model, labels, onCopyLink, copiedId }: Props) {
  const showCommission = model.audience === "seller";

  return (
    <article
      className="flex min-h-[280px] min-w-0 flex-col overflow-hidden rounded-2xl border border-[#E7E8F7] bg-white shadow-sm"
      data-commercial-product-card="shared-v2"
      data-product-store-card-family="commercial-v2"
      data-audience={model.audience}
      data-product-id={model.id}
    >
      <div className="relative aspect-[16/9] max-h-40 bg-gradient-to-br from-[#F6F7FF] via-[#F0EAFE] to-white">
        {model.imageUrl ? (
          <Image
            src={model.imageUrl}
            alt=""
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 33vw"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-[#7C3AED]" aria-hidden>
            <Package className="h-10 w-10" strokeWidth={1.5} />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <div className="min-w-0 space-y-1">
          <h3 className="text-base font-semibold tracking-tight text-[#172033]">
            <Link
              href={model.detailHref}
              className={`hover:underline ${AppPremiumShell.focusRing}`}
            >
              {model.title}
            </Link>
          </h3>
          {showCommission && labels.sellerBadge ? (
            <p className="text-xs font-medium uppercase tracking-wide text-[#7C3AED]">
              {labels.sellerBadge}
            </p>
          ) : null}
        </div>

        {model.features.length > 0 ? (
          <ul className="space-y-1.5">
            {model.features.map((line) => (
              <li key={line} className="text-sm leading-relaxed text-[#64748B]">
                {line}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-auto space-y-3 pt-2">
          <div>
            {model.priceLabel ? (
              <p className="text-xl font-semibold tabular-nums text-[#172033]">{model.priceLabel}</p>
            ) : (
              <p className="text-sm text-[#64748B]">{labels.priceUnavailable}</p>
            )}
            {model.priceHint ? (
              <p className="mt-0.5 text-xs text-[#94A3B8]">{model.priceHint}</p>
            ) : null}
          </div>

          {showCommission ? (
            <p className="text-sm text-[#475569]">
              <span className="font-medium text-[#172033]">{labels.commissionLabel}: </span>
              {model.commissionConfigured && model.commissionLabel
                ? model.commissionLabel
                : labels.commissionUnavailable}
            </p>
          ) : null}

          <div className="flex flex-col gap-2">
            {model.primaryAction === "copy_link" && model.promotePath && onCopyLink ? (
              <button
                type="button"
                className={primaryClass}
                onClick={() => onCopyLink(model.promotePath!, model.id)}
              >
                <Copy className="h-4 w-4" aria-hidden />
                {copiedId === model.id ? labels.copied : labels.copyLink}
              </button>
            ) : null}
            <Link href={model.detailHref} className={secondaryClass}>
              <ExternalLink className="h-4 w-4" aria-hidden />
              {labels.openDetails}
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
