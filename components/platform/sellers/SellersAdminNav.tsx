"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import {
  Award,
  BookOpen,
  ClipboardList,
  FileText,
  Handshake,
  LayoutDashboard,
  Link2,
  MessageSquare,
  Package,
  Percent,
  Settings,
  ShoppingBag,
  Wallet,
} from "lucide-react";
import { SELLERS_ADMIN_NAV, sellersAdminNavActive } from "@/lib/platform/sellers-admin-nav";

const TAB_ICONS: Record<(typeof SELLERS_ADMIN_NAV)[number]["id"], LucideIcon> = {
  overview: LayoutDashboard,
  partners: Handshake,
  products: Package,
  commissionRates: Percent,
  attribution: Link2,
  academy: BookOpen,
  materials: FileText,
  leadsSales: ShoppingBag,
  commissions: Award,
  settlements: Wallet,
  messages: MessageSquare,
  audit: ClipboardList,
  settings: Settings,
};

export function SellersAdminNav({
  labels,
  label,
}: {
  labels: Record<string, string>;
  label: string;
}) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="overflow-x-auto">
      <ul className="flex min-w-max flex-wrap gap-1 border-b border-[color:var(--aipify-border)] pb-px">
        {SELLERS_ADMIN_NAV.map((item) => {
          const active = sellersAdminNavActive(pathname, item.href);
          const Icon = TAB_ICONS[item.id];
          return (
            <li key={item.id}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-t-lg px-2.5 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--aipify-focus-ring)] ${
                  active
                    ? "bg-[color:var(--aipify-companion-purple)] text-white"
                    : "text-[color:var(--aipify-text-secondary)] hover:bg-[color:var(--aipify-surface-muted)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>{labels[item.id] ?? item.id}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
