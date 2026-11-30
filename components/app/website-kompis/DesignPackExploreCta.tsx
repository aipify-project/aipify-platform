"use client";

import Link from "next/link";
import { DESIGN_PACK_PRODUCT } from "@/lib/kompis-design-pack";

type Props = {
  /** Localized button label, e.g. "Kjøp Design Pack" / "Buy Design Pack". */
  label: string;
  className?: string;
};

/**
 * Compact icon+text CTA to APP Explore for Design Pack discovery.
 * Never points at dead /app/store?product=… routes.
 */
export function DesignPackExploreCta({ label, className = "" }: Props) {
  return (
    <Link
      href={DESIGN_PACK_PRODUCT.learnMoreHref}
      className={`inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white shadow-sm hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] ${className}`}
    >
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
      <span>{label}</span>
    </Link>
  );
}
