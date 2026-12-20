"use client";

import {
  SUBSCRIPTION_VISIBLE_TAB_IDS,
  type SubscriptionTabId,
} from "@/lib/commercial-packages/subscription-tabs";
import { AppPremiumShell } from "@/lib/design/app-premium-shell";
import {
  CreditCard,
  Gauge,
  Globe,
  LayoutDashboard,
  Package,
  Receipt,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

export type SubscriptionTabLabels = Record<SubscriptionTabId, string>;

const TAB_ICONS: Partial<Record<SubscriptionTabId, LucideIcon>> = {
  overview: LayoutDashboard,
  products: Package,
  capacity: Gauge,
  sites: Globe,
  license: ShieldCheck,
  invoices: Receipt,
  payment: CreditCard,
};

const TAB_ORDER: readonly SubscriptionTabId[] = SUBSCRIPTION_VISIBLE_TAB_IDS;

/** Active tab: green outline (#16A34A), not filled purple pills. */
const ACTIVE_TAB_CLASS =
  "border-2 border-[#16A34A] bg-white text-[#172033] shadow-sm ring-1 ring-[#16A34A]/15";
const IDLE_TAB_CLASS =
  "border border-[#E0E3EB] bg-[var(--app-soft-surface)] text-[#64748B] hover:border-[#7950DF]/40 hover:text-[#7950DF]";

type SubscriptionTabNavProps = {
  active: SubscriptionTabId;
  labels: SubscriptionTabLabels;
  onSelect: (tab: SubscriptionTabId) => void;
  hiddenTabs?: readonly SubscriptionTabId[];
};

export function SubscriptionTabNav({
  active,
  labels,
  onSelect,
  hiddenTabs = [],
}: SubscriptionTabNavProps) {
  return (
    <div className="-mx-1 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:thin]">
      <div
        role="tablist"
        aria-label={labels.overview}
        className="flex min-w-max gap-2 px-1 sm:flex-wrap sm:min-w-0"
      >
        {TAB_ORDER.map((id) => {
          if (hiddenTabs.includes(id)) return null;
          const Icon = TAB_ICONS[id];
          if (!Icon) return null;
          const selected = active === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={`subscription-tab-${id}`}
              aria-selected={selected}
              aria-controls={`subscription-panel-${id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onSelect(id)}
              className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-xl px-3.5 text-sm font-medium transition-colors motion-reduce:transition-none sm:h-10 ${AppPremiumShell.focusRing} ${
                selected ? ACTIVE_TAB_CLASS : IDLE_TAB_CLASS
              }`}
            >
              <Icon
                aria-hidden
                className={`size-[18px] shrink-0 ${selected ? "text-[#16A34A]" : "text-[#7950DF]"}`}
                strokeWidth={2}
              />
              <span>{labels[id]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
