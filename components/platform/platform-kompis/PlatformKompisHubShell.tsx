"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import { PlatformLayoutClasses } from "@/lib/design/platform-layout";
import type { PlatformKompisHubLabels } from "@/lib/platform-kompis/labels";

const TABS = [
  {
    id: "overview",
    href: "/platform/kompis-ai",
    icon: "nav.help" as const,
  },
  {
    id: "knowledge",
    href: "/platform/knowledge/evolution-center",
    icon: "nav.knowledge" as const,
  },
  {
    id: "communication",
    href: "/platform/communications",
    icon: "comm.messages" as const,
  },
  {
    id: "insight",
    href: "/platform/intelligence/learning-queue",
    icon: "sales.analytics" as const,
  },
  {
    id: "models",
    href: "/platform/kompis-ai#models-performance",
    icon: "system.health" as const,
  },
  {
    id: "settings",
    href: "/platform/settings",
    icon: "nav.settings" as const,
  },
] as const;

type HubTabId = (typeof TABS)[number]["id"];

function resolveActiveTab(pathname: string, hash: string): HubTabId {
  if (pathname.startsWith("/platform/knowledge")) return "knowledge";
  if (pathname.startsWith("/platform/communications")) return "communication";
  if (pathname.startsWith("/platform/intelligence/learning")) return "insight";
  if (pathname.startsWith("/platform/settings")) return "settings";
  if (pathname === "/platform/kompis-ai" || pathname.startsWith("/platform/kompis-ai/")) {
    return hash === "#models-performance" ? "models" : "overview";
  }
  return "overview";
}

type PlatformKompisHubShellProps = {
  labels: PlatformKompisHubLabels;
  children: React.ReactNode;
};

export function PlatformKompisHubShell({ labels, children }: PlatformKompisHubShellProps) {
  const pathname = usePathname() || "";
  const HelpIcon = AIPIFY_ICONS["nav.help"].component;
  const [hash, setHash] = useState("");

  useEffect(() => {
    const syncHash = () => setHash(window.location.hash);
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [pathname]);

  const activeId = resolveActiveTab(pathname, hash);

  return (
    <div className={PlatformLayoutClasses.page}>
      <header className={PlatformLayoutClasses.pageHeader}>
        <div className="flex items-center gap-2">
          <HelpIcon className="size-5 text-violet-700" aria-hidden />
          <h1 className={PlatformLayoutClasses.pageTitle}>{labels.title}</h1>
        </div>
        <p className={PlatformLayoutClasses.pageSubtitle}>{labels.subtitle}</p>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label={labels.title}>
        {TABS.map((tab) => {
          const active = tab.id === activeId;
          const Icon = AIPIFY_ICONS[tab.icon].component;
          const label = labels.tabs[tab.id];
          return (
            <Link
              key={tab.id}
              href={tab.href}
              className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ring-1 ${
                active ? PlatformLayoutClasses.tabActive : PlatformLayoutClasses.tabIdle
              }`}
              aria-current={active ? "page" : undefined}
            >
              <Icon className="size-4" aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className={PlatformLayoutClasses.pageWidth}>{children}</div>
    </div>
  );
}
