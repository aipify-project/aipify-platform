"use client";

import Link from "next/link";
import {
  DESIGN_PACK_PRODUCT,
  resolveDesignPackExploreCtaKind,
  type DesignPackExploreCtaKind,
} from "@/lib/kompis-design-pack";

type Props = {
  /** Localized button label — must match kind (view vs buy). */
  label: string;
  /** Defaults from commercial runtime; callers may override for tests. */
  kind?: DesignPackExploreCtaKind;
  className?: string;
};

/**
 * Compact icon+text CTA to APP Explore for Design Pack discovery.
 * Never points at dead /app/store?product=… routes.
 * When checkout is closed, label must be View/Explore — never Buy.
 */
export function DesignPackExploreCta({ label, kind, className = "" }: Props) {
  const resolvedKind = kind ?? resolveDesignPackExploreCtaKind(DESIGN_PACK_PRODUCT.purchaseCtaAllowed);
  return (
    <Link
      href={DESIGN_PACK_PRODUCT.learnMoreHref}
      className={`inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white shadow-sm hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] ${className}`}
      data-design-pack-cta={resolvedKind}
    >
      {resolvedKind === "buy" ? (
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <path d="M12 5v14M5 12h14" strokeLinecap="round" />
          <rect x="3" y="3" width="18" height="18" rx="3" opacity="0.35" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" strokeLinecap="round" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      )}
      <span>{label}</span>
    </Link>
  );
}
