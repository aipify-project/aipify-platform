"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Archive,
  Ban,
  Building2,
  HeartHandshake,
  LayoutDashboard,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  CUSTOMERS_CREATE_HREF,
  CUSTOMERS_HUB_TABS,
  CUSTOMERS_LICENSE_CENTER_HREF,
  CUSTOMERS_SUPPORT_HREF,
  getCustomersHubActiveTabId,
  type CustomersHubTab,
} from "@/lib/platform/customers-hub";

type PlatformCustomersHubTabsProps = {
  labels: {
    overview: string;
    organizations: string;
    users: string;
    customerSuccess: string;
    suspended: string;
    archive: string;
    supportLink: string;
    createCustomer: string;
    openLicenses: string;
  };
  ariaLabel: string;
  title: string;
  subtitle: string;
};

const TAB_ICONS: Record<CustomersHubTab["icon"], LucideIcon> = {
  "layout-dashboard": LayoutDashboard,
  "building-2": Building2,
  users: Users,
  "heart-handshake": HeartHandshake,
  ban: Ban,
  archive: Archive,
};

function resolveTabLabel(
  tab: CustomersHubTab,
  labels: PlatformCustomersHubTabsProps["labels"],
): string {
  if (tab.id === "overview") return labels.overview;
  if (tab.id === "organizations") return labels.organizations;
  if (tab.id === "users") return labels.users;
  if (tab.id === "customerSuccess") return labels.customerSuccess;
  if (tab.id === "suspended") return labels.suspended;
  return labels.archive;
}

export function PlatformCustomersHubTabs({
  labels,
  ariaLabel,
  title,
  subtitle,
}: PlatformCustomersHubTabsProps) {
  const pathname = usePathname() || "";
  const activeId = getCustomersHubActiveTabId(pathname);

  return (
    <div className="space-y-4" data-customers-hub="v1">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-[color:var(--aipify-text)]">
            {title}
          </h1>
          <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">{subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={CUSTOMERS_CREATE_HREF}
            className="inline-flex min-h-9 items-center gap-2 rounded-xl bg-[#7950DF] px-3 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7950DF]"
          >
            {labels.createCustomer}
          </Link>
          <Link
            href={CUSTOMERS_SUPPORT_HREF}
            className="inline-flex min-h-9 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-medium text-[color:var(--aipify-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7950DF]"
          >
            {labels.supportLink}
          </Link>
          <Link
            href={CUSTOMERS_LICENSE_CENTER_HREF}
            className="inline-flex min-h-9 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-medium text-[color:var(--aipify-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7950DF]"
          >
            {labels.openLicenses}
          </Link>
        </div>
      </header>

      <nav aria-label={ariaLabel} className="-mx-1 overflow-x-auto px-1 pb-1">
        <ul className="flex min-w-max flex-nowrap gap-2">
          {CUSTOMERS_HUB_TABS.map((tab) => {
            const active = tab.id === activeId;
            const Icon = TAB_ICONS[tab.icon];
            return (
              <li key={tab.id} className="shrink-0">
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-9 items-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7950DF] ${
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
