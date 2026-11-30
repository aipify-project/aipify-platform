"use client";

/**
 * Equal-height Tracking / store integration card (D02).
 */

import Image from "next/image";
import { Link2, Settings2 } from "lucide-react";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import type { AipifyStatusKind } from "@/lib/design/status-system";
import {
  COMMERCE_INTEGRATION_BRAND_SRC,
  type CommerceIntegrationBrandId,
} from "@/lib/sales-partner-commercial-product/commerce-brand-assets";

export type MerchantIntegrationCardProps = {
  brandId: CommerceIntegrationBrandId;
  title: string;
  body: string;
  statusLabel: string;
  statusKind: AipifyStatusKind;
  ctaLabel: string;
  ctaKind: "connect" | "setup";
  disabledReason: string;
  selected?: boolean;
};

export function MerchantIntegrationCard({
  brandId,
  title,
  body,
  statusLabel,
  statusKind,
  ctaLabel,
  ctaKind,
  disabledReason,
  selected = false,
}: MerchantIntegrationCardProps) {
  const src = COMMERCE_INTEGRATION_BRAND_SRC[brandId];
  const CtaIcon = ctaKind === "connect" ? Link2 : Settings2;

  return (
    <article
      className={`flex h-full min-h-[280px] flex-col overflow-hidden rounded-2xl border bg-white shadow-sm ${
        selected
          ? "border-2 border-[#16954B]"
          : "border-[color:var(--aipify-border)]"
      }`}
    >
      <div className="flex h-[88px] items-center justify-center bg-[color:var(--aipify-surface-muted)]/70 px-4">
        <Image
          src={src}
          alt=""
          width={220}
          height={56}
          className="h-14 w-auto max-w-full object-contain"
          unoptimized
        />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-semibold text-[color:var(--aipify-text-primary)]">
            {title}
          </h3>
          <AipifyStatusBadge kind={statusKind} label={statusLabel} />
        </div>
        <p className="flex-1 text-sm text-[color:var(--aipify-text-secondary)]">{body}</p>
        <button
          type="button"
          disabled
          title={disabledReason}
          className="mt-auto inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-[10px] border border-[color:var(--aipify-companion-purple)]/40 bg-white px-3 text-sm font-medium text-[color:var(--aipify-companion-purple)] opacity-70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed"
        >
          <CtaIcon className="h-4 w-4" aria-hidden />
          {ctaLabel}
        </button>
        <p className="text-xs text-[color:var(--aipify-text-muted)]">{disabledReason}</p>
      </div>
    </article>
  );
}
