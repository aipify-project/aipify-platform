"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Globe,
  History,
  LayoutDashboard,
  Monitor,
  Package,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import {
  getLicensesHubActiveTabId,
  LICENSES_CUSTOMERS_HREF,
  LICENSES_HUB_TABS,
  type LicensesHubTab,
} from "@/lib/platform/licenses-hub";

type PlatformLicensesHubTabsProps = {
  labels: {
    overview: string;
    register: string;
    entitlements: string;
    installations: string;
    domains: string;
    history: string;
    openCustomers: string;
  };
  ariaLabel: string;
  title: string;
  subtitle: string;
};

const TAB_ICONS: Record<LicensesHubTab["icon"], LucideIcon> = {
  "layout-dashboard": LayoutDashboard,
  "shield-check": ShieldCheck,
  package: Package,
  monitor: Monitor,
  globe: Globe,
  history: History,
};

function resolveTabLabel(
  tab: LicensesHubTab,
  labels: PlatformLicensesHubTabsProps["labels"],
): string {
  if (tab.id === "overview") return labels.overview;
  if (tab.id === "register") return labels.register;
  if (tab.id === "entitlements") return labels.entitlements;
  if (tab.id === "installations") return labels.installations;
  if (tab.id === "domains") return labels.domains;
  return labels.history;
}

export function PlatformLicensesHubTabs({
  labels,
  ariaLabel,
  title,
  subtitle,
}: PlatformLicensesHubTabsProps) {
  const pathname = usePathname() || "";
  const activeId = getLicensesHubActiveTabId(pathname);

  return (
    <div className="space-y-4" data-licenses-hub="v1">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7950DF]">
            <ShieldCheck className="h-6 w-6" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-[color:var(--aipify-text)]">
              {title}
            </h1>
            <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">{subtitle}</p>
          </div>
        </div>
        <Link
          href={LICENSES_CUSTOMERS_HREF}
          className="inline-flex min-h-9 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-medium text-[color:var(--aipify-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7950DF]"
        >
          {labels.openCustomers}
        </Link>
      </header>

      <nav aria-label={ariaLabel} className="-mx-1 overflow-x-auto px-1 pb-1">
        <ul className="flex min-w-max flex-nowrap gap-2">
          {LICENSES_HUB_TABS.map((tab) => {
            const active = tab.id === activeId;
            const Icon = TAB_ICONS[tab.icon];
            return (
              <li key={tab.id} className="shrink-0">
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-9 items-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7950DF] ${
                    active
                      ? "border-2 border-[#16A34A] bg-white text-[color:var(--aipify-text)]"
                      : "border border-[color:var(--aipify-border)] bg-white text-[color:var(--aipify-text)] hover:bg-[color:var(--aipify-surface-muted)]"
                  }`}
                >
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#F0EAFE] text-[#7950DF]">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  {resolveTabLabel(tab, labels)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
