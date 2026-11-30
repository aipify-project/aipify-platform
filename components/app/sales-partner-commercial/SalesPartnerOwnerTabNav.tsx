"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  SALES_PARTNER_OWNER_TABS,
  resolveSalesPartnerOwnerTab,
  type SalesPartnerOwnerTabId,
} from "@/lib/sales-partner-commercial-product/owner-module-tabs";

type Props = {
  labels: Record<SalesPartnerOwnerTabId, string>;
};

/**
 * Compact horizontal owner tabs — selected tile uses green outline per product standard.
 */
export function SalesPartnerOwnerTabNav({ labels }: Props) {
  const pathname = usePathname() || "";
  const active = resolveSalesPartnerOwnerTab(pathname);

  return (
    <nav
      aria-label={labels.overview}
      className="flex flex-wrap gap-2 border-b border-[color:var(--aipify-border)] pb-3"
    >
      {SALES_PARTNER_OWNER_TABS.map((tab) => {
        const selected = tab.id === active;
        return (
          <Link
            key={tab.id}
            href={tab.href}
            className={`rounded-xl px-3 py-2 text-sm font-medium transition ${
              selected
                ? "border-2 border-emerald-500 bg-white text-[color:var(--aipify-text-primary)]"
                : "border border-transparent bg-white/70 text-[color:var(--aipify-text-secondary)] hover:border-[color:var(--aipify-border)]"
            }`}
            aria-current={selected ? "page" : undefined}
          >
            {labels[tab.id]}
          </Link>
        );
      })}
    </nav>
  );
}
