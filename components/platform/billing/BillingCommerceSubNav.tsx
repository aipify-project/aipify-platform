"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BillingCommerceModuleIcon } from "@/components/platform/billing/BillingCommerceIcons";
import {
  FINANCE_CENTER_TABS,
  getFinanceCenterActiveSecondaryId,
  getFinanceCenterActiveTabId,
  type FinanceCenterPrimaryTab,
  type FinanceCenterTabId,
} from "@/lib/platform/billing-commerce-center/finance-tabs";

type BillingCommerceSubNavProps = {
  /** Localized primary tab labels keyed by tab id. */
  tabLabels: Record<FinanceCenterTabId, string>;
  /** Localized secondary labels keyed by secondary id. */
  secondaryLabels: Record<string, string>;
  ariaLabel: string;
  secondaryAriaLabel: string;
};

function primaryClass(active: boolean): string {
  return active
    ? "inline-flex items-center gap-2 rounded-lg border-2 border-emerald-500 bg-white px-3 py-2 text-sm font-semibold text-slate-900 shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
    : "inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500";
}

function secondaryClass(active: boolean): string {
  return active
    ? "inline-flex items-center rounded-md border border-emerald-500 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
    : "inline-flex items-center rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500";
}

export function BillingCommerceSubNav({
  tabLabels,
  secondaryLabels,
  ariaLabel,
  secondaryAriaLabel,
}: BillingCommerceSubNavProps) {
  const pathname = usePathname();
  const activeTabId = getFinanceCenterActiveTabId(pathname);
  const activeTab = FINANCE_CENTER_TABS.find((tab) => tab.id === activeTabId) as
    | FinanceCenterPrimaryTab
    | undefined;
  const activeSecondaryId = activeTab
    ? getFinanceCenterActiveSecondaryId(pathname, activeTab.id)
    : null;

  return (
    <div className="space-y-2">
      <nav
        className="rounded-2xl border border-slate-200/90 bg-white/90 px-3 py-3 shadow-[0_1px_2px_rgba(32,35,54,0.04)] sm:px-4"
        aria-label={ariaLabel}
      >
        <div className="-mx-1 flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {FINANCE_CENTER_TABS.map((tab) => {
            const active = tab.id === activeTabId;
            return (
              <Link
                key={tab.id}
                href={tab.href}
                className={primaryClass(active)}
                aria-current={active ? "page" : undefined}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F0EAFE] text-[#7C3AED]">
                  <BillingCommerceModuleIcon icon={tab.icon} className="h-4 w-4" />
                </span>
                <span className="whitespace-nowrap">{tabLabels[tab.id] ?? tab.id}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {activeTab && activeTab.secondary.length > 0 ? (
        <nav
          className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2 sm:px-4"
          aria-label={secondaryAriaLabel}
        >
          <div className="-mx-0.5 flex gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible">
            {activeTab.secondary.map((item) => {
              const active = item.id === activeSecondaryId;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className={secondaryClass(active)}
                  aria-current={active ? "page" : undefined}
                >
                  {secondaryLabels[item.id] ?? item.id}
                </Link>
              );
            })}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
