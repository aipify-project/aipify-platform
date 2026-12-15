"use client";

/**
 * Equal-height Tracking / Commerce Integration card.
 * Brand mark from shared IntegrationProviderLogo; Lucide fallback for Aipify surfaces.
 */

import { Link2, Settings2 } from "lucide-react";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import type { AipifyStatusKind } from "@/lib/design/status-system";
import type { CicCategoryIcon, CicProviderId } from "@/lib/commerce-integration-center";
import { IntegrationProviderLogo } from "./IntegrationProviderLogo";

export type MerchantIntegrationCardProps = {
  providerId: CicProviderId;
  /** Explicit local asset path — preferred override. */
  logoSrc?: string | null;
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
  providerId,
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
        <IntegrationProviderLogo
          providerId={providerId}
          src={logoSrc}
          categoryIcon={categoryIcon}
          size="md"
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
          disabled={ctaDisabled}
          title={ctaDisabled ? disabledReason : undefined}
          onClick={() => {
            if (!ctaDisabled) onCtaClick?.();
          }}
          className={`mt-auto inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-[10px] border border-[color:var(--aipify-companion-purple)]/40 bg-white px-3 text-sm font-medium text-[color:var(--aipify-companion-purple)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed ${
            ctaDisabled ? "opacity-70" : "hover:bg-[color:var(--aipify-companion-purple)]/5"
          }`}
        >
          <CtaIcon className="h-4 w-4" aria-hidden />
          {ctaLabel}
        </button>
        <p className="text-xs text-[color:var(--aipify-text-muted)]">{disabledReason}</p>
      </div>
    </article>
  );
}
