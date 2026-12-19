"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  GraduationCap,
  Link2,
  MessageSquare,
  Package,
  Percent,
  FolderOpen,
  FileText,
  UserRound,
} from "lucide-react";

export type MerchantSellerWorkspaceNavItem = {
  href: string;
  label: string;
  icon: "products" | "links" | "commissions" | "materials" | "academy" | "messages" | "terms" | "profile";
};

const ICONS = {
  products: Package,
  links: Link2,
  commissions: Percent,
  materials: FolderOpen,
  academy: GraduationCap,
  messages: MessageSquare,
  terms: FileText,
  profile: UserRound,
} as const;

function isActive(pathname: string, href: string): boolean {
  const path = href.split("?")[0] ?? href;
  if (path === "/app/academy") {
    return pathname === "/app/academy" || pathname.startsWith("/app/academy/");
  }
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function MerchantSellerWorkspaceNav({
  items,
  ariaLabel,
}: {
  items: readonly MerchantSellerWorkspaceNavItem[];
  ariaLabel: string;
}) {
  const pathname = usePathname() ?? "";
  return (
    <nav
      aria-label={ariaLabel}
      className="flex flex-wrap gap-2"
    >
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={
              active
                ? "inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-600 bg-emerald-50 px-3 text-sm font-semibold text-emerald-900"
                : "inline-flex min-h-11 items-center gap-2 rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-medium text-[color:var(--aipify-text-secondary)] hover:bg-[#F6F7FF]"
            }
            aria-current={active ? "page" : undefined}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
