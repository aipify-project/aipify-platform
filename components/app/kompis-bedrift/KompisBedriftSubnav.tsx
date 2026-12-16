"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Calendar,
  FileText,
  LayoutDashboard,
  Link2,
  MessagesSquare,
  Packages,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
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
  icon: LucideIcon;
}> = [
  { key: "dashboard", href: FOUNDATION_NAV_BINDINGS.kompisBedriftDashboard, icon: LayoutDashboard },
  { key: "employees", href: FOUNDATION_NAV_BINDINGS.kompisBedriftEmployees, icon: Users },
  { key: "documents", href: FOUNDATION_NAV_BINDINGS.kompisBedriftDocuments, icon: FileText },
  { key: "knowledge", href: FOUNDATION_NAV_BINDINGS.kompisBedriftFaq, icon: BookOpen },
  { key: "communications", href: FOUNDATION_NAV_BINDINGS.kompisBedriftComms, icon: MessagesSquare },
  { key: "meetings", href: FOUNDATION_NAV_BINDINGS.kompisBedriftMeetings, icon: Calendar },
  { key: "modules", href: FOUNDATION_NAV_BINDINGS.kompisBedriftModules, icon: Packages },
  { key: "connection", href: FOUNDATION_NAV_BINDINGS.kompisBedriftConnection, icon: Link2 },
  { key: "settings", href: FOUNDATION_NAV_BINDINGS.kompisBedriftSettings, icon: Settings },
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
          const Icon = item.icon;
          return (
            <li key={item.href}>
              {active ? (
                <span
                  className="inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 border-[var(--app-primary)] px-3 py-2.5 text-sm font-semibold text-[var(--app-primary)]"
                  aria-current="page"
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden />
                  {label}
                </span>
              ) : (
                <Link
                  href={item.href}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded px-3 py-2.5 text-sm font-medium text-[var(--app-text-muted)] hover:text-[var(--app-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden />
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
