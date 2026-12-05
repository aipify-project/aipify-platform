"use client";

/**
 * Equal-height Tracking / Commerce Integration card.
 * Brand mark when authorized/local asset exists; otherwise Lucide category icon (no fake logos).
 */

import Image from "next/image";
import type { ComponentType } from "react";
import {
  CodeXml,
  CreditCard,
  Globe,
  Link2,
  Link as LinkIcon,
  Settings2,
  ShoppingBag,
  Webhook,
} from "lucide-react";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import type { AipifyStatusKind } from "@/lib/design/status-system";
import {
  COMMERCE_INTEGRATION_BRAND_SRC,
  type CommerceIntegrationBrandId,
} from "@/lib/sales-partner-commercial-product/commerce-brand-assets";
import type { CicCategoryIcon } from "@/lib/commerce-integration-center";

const CATEGORY_ICONS: Record<
  CicCategoryIcon,
  ComponentType<{ className?: string; "aria-hidden"?: boolean }>
> = {
  "shopping-bag": ShoppingBag,
  "credit-card": CreditCard,
  globe: Globe,
  "code-xml": CodeXml,
  webhook: Webhook,
  link: LinkIcon,
};

export type MerchantIntegrationCardProps = {
  /** Legacy four-card brand ids (Shopify/Woo/WordPress/other). */
  brandId?: CommerceIntegrationBrandId;
  /** Explicit local asset path — preferred over brandId when set. */
  logoSrc?: string | null;
  /** Shown when no logoSrc / brand mark (honest fallback, not a fake logo). */
  categoryIcon?: CicCategoryIcon;
  title: string;
  body: string;
  statusLabel: string;
  statusKind: AipifyStatusKind;
  ctaLabel: string;
  ctaKind: "connect" | "setup";
  disabledReason: string;
  /** When false, CTA is clickable (e.g. open wizard). Default true. */
  ctaDisabled?: boolean;
  onCtaClick?: () => void;
  selected?: boolean;
};

export function MerchantIntegrationCard({
  brandId,
  logoSrc,
  categoryIcon = "shopping-bag",
  title,
  body,
  statusLabel,
  statusKind,
  ctaLabel,
  ctaKind,
  disabledReason,
  ctaDisabled = true,
  onCtaClick,
  selected = false,
}: MerchantIntegrationCardProps) {
  const src =
    logoSrc ?? (brandId ? COMMERCE_INTEGRATION_BRAND_SRC[brandId] : null);
  const CtaIcon = ctaKind === "connect" ? Link2 : Settings2;
  const FallbackIcon = CATEGORY_ICONS[categoryIcon];

  return (
    <article
      className={`flex h-full min-h-[280px] flex-col overflow-hidden rounded-2xl border bg-white shadow-sm ${
        selected
          ? "border-2 border-[#16954B]"
          : "border-[color:var(--aipify-border)]"
      }`}
    >
      <div className="flex h-[88px] items-center justify-center bg-[color:var(--aipify-surface-muted)]/70 px-4">
        {src ? (
          <Image
            src={src}
            alt=""
            width={220}
            height={56}
            className="h-14 w-auto max-w-full object-contain"
            unoptimized
          />
        ) : (
          <span
            className="inline-flex h-14 w-14 items-center justify-center rounded-xl bg-[color:var(--aipify-companion-purple)]/10 text-[color:var(--aipify-companion-purple)]"
            aria-hidden
          >
            <FallbackIcon className="h-7 w-7" />
          </span>
        )}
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
          disabled={ctaDisabled}
          title={ctaDisabled ? disabledReason : undefined}
          onClick={() => {
            if (!ctaDisabled) onCtaClick?.();
          }}
          className={`mt-auto inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-[10px] border border-[color:var(--aipify-companion-purple)]/40 bg-white px-3 text-sm font-medium text-[color:var(--aipify-companion-purple)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed ${
            ctaDisabled ? "opacity-70" : "hover:bg-[color:var(--aipify-companion-purple)]/5"
          }`}
        >
          <CtaIcon className="h-4 w-4" aria-hidden />
          {ctaLabel}
        </button>
        {ctaDisabled ? (
          <p className="text-xs text-[color:var(--aipify-text-muted)]">{disabledReason}</p>
        ) : (
          <p className="text-xs text-[color:var(--aipify-text-muted)]">
            {disabledReason}
          </p>
        )}
      </div>
    </article>
  );
}
