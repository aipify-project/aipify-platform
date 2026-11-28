"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";

export type KompisBedriftSubnavLabels = {
  dashboard: string;
  employees: string;
  documents: string;
  knowledge: string;
  communications: string;
  meetings: string;
  modules: string;
  connection: string;
  settings: string;
  ariaLabel: string;
};

const ITEMS: Array<{
  key: keyof Omit<KompisBedriftSubnavLabels, "ariaLabel">;
  href: string;
}> = [
  { key: "dashboard", href: FOUNDATION_NAV_BINDINGS.kompisBedriftDashboard },
  { key: "employees", href: FOUNDATION_NAV_BINDINGS.kompisBedriftEmployees },
  { key: "documents", href: FOUNDATION_NAV_BINDINGS.kompisBedriftDocuments },
  { key: "knowledge", href: FOUNDATION_NAV_BINDINGS.kompisBedriftFaq },
  { key: "communications", href: FOUNDATION_NAV_BINDINGS.kompisBedriftComms },
  { key: "meetings", href: FOUNDATION_NAV_BINDINGS.kompisBedriftMeetings },
  { key: "modules", href: FOUNDATION_NAV_BINDINGS.kompisBedriftModules },
  { key: "connection", href: FOUNDATION_NAV_BINDINGS.kompisBedriftConnection },
  { key: "settings", href: FOUNDATION_NAV_BINDINGS.kompisBedriftSettings },
];

function isActive(pathname: string, href: string): boolean {
  if (href === FOUNDATION_NAV_BINDINGS.kompisBedriftDashboard) {
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function KompisBedriftSubnav({ labels }: { labels: KompisBedriftSubnavLabels }) {
  const pathname = usePathname() || FOUNDATION_NAV_BINDINGS.kompisBedriftDashboard;

  return (
    <nav
      aria-label={labels.ariaLabel}
      className="mb-5 overflow-x-auto border-b border-[var(--app-border)]"
    >
      <ul className="flex min-w-max gap-1 px-0.5">
        {ITEMS.map((item) => {
          const active = isActive(pathname, item.href);
          const label = labels[item.key];
          return (
            <li key={item.href}>
              {active ? (
                <span
                  className="inline-flex whitespace-nowrap border-b-2 border-[var(--app-primary)] px-3 py-2.5 text-sm font-semibold text-[var(--app-primary)]"
                  aria-current="page"
                >
                  {label}
                </span>
              ) : (
                <Link
                  href={item.href}
                  className="inline-flex whitespace-nowrap rounded px-3 py-2.5 text-sm font-medium text-[var(--app-text-muted)] hover:text-[var(--app-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                >
                  {label}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
