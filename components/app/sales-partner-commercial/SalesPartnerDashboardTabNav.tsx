"use client";

import {
  ChartNoAxesCombined,
  History,
  LayoutDashboard,
  ListChecks,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import {
  SALES_PARTNER_DASHBOARD_TAB_IDS,
  type SalesPartnerDashboardTabId,
} from "@/lib/sales-partner-commercial-product/dashboard-tabs";

export type SalesPartnerDashboardTabLabels = Record<SalesPartnerDashboardTabId, string>;

const TAB_ICONS: Record<SalesPartnerDashboardTabId, LucideIcon> = {
  overview: LayoutDashboard,
  setup: ListChecks,
  recruitment: UserPlus,
  activity: History,
  results: ChartNoAxesCombined,
};

const ACTIVE =
  "border-2 border-[#16A34A] bg-white text-[#172033] shadow-sm ring-1 ring-[#16A34A]/15";
const IDLE =
  "border border-[#E0E3EB] bg-[var(--app-soft-surface,#F7F6F3)] text-[#64748B] hover:border-[#7950DF]/40 hover:text-[#7950DF]";

type Props = {
  active: SalesPartnerDashboardTabId;
  labels: SalesPartnerDashboardTabLabels;
  onSelect: (tab: SalesPartnerDashboardTabId) => void;
};

export function SalesPartnerDashboardTabNav({ active, labels, onSelect }: Props) {
  return (
    <div className="-mx-1 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:thin]">
      <div
        role="tablist"
        aria-label={labels.overview}
        className="flex min-w-max gap-2 px-1 sm:flex-wrap sm:min-w-0"
      >
        {SALES_PARTNER_DASHBOARD_TAB_IDS.map((id) => {
          const Icon = TAB_ICONS[id];
          const selected = active === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={`sp-dashboard-tab-${id}`}
              aria-selected={selected}
              aria-controls={`sp-dashboard-panel-${id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onSelect(id)}
              className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-xl px-3.5 text-sm font-medium transition-colors sm:h-10 ${
                selected ? ACTIVE : IDLE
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
