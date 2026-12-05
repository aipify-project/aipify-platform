"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ComponentType } from "react";
import {
  Activity,
  ClipboardList,
  Gauge,
  LayoutDashboard,
  Plane,
  Plug,
  ScrollText,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  getDriftActiveTabId,
  getDriftTabsForHub,
  type DriftHubId,
  type DriftHubTab,
  type DriftHubTabId,
} from "@/lib/platform/drift-hub";

type PlatformDriftHubTabsProps = {
  hub: DriftHubId;
  labels: Record<string, string>;
  ariaLabel: string;
};

const TAB_ICONS: Record<DriftHubTabId, ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  overview: LayoutDashboard,
  platformHealth: Gauge,
  installations: Plug,
  actionCenter: ClipboardList,
  auditLogs: ScrollText,
  pilot: Plane,
  deployments: Activity,
  websiteVerification: ShieldCheck,
  verificationHistory: ScrollText,
  kompis: Sparkles,
};

function resolveTabLabel(tab: DriftHubTab, labels: Record<string, string>): string {
  return labels[tab.id] ?? tab.id;
}

/**
 * Operations / Drift hub tabs — match Platform Dashboard: icon + text, green selected outline.
 * No legacy purple-filled pill strip.
 */
export function PlatformDriftHubTabs({ hub, labels, ariaLabel }: PlatformDriftHubTabsProps) {
  const pathname = usePathname() || "";
  const searchParams = useSearchParams();
  const tabs = getDriftTabsForHub(hub);
  if (tabs.length <= 1) return null;

  const activeId = getDriftActiveTabId(pathname, searchParams);

  return (
    <nav aria-label={ariaLabel} className="-mx-1 overflow-x-auto px-1 pb-1">
      <ul className="flex min-w-max flex-nowrap gap-2">
        {tabs.map((tab) => {
          const active = tab.id === activeId;
          const Icon = TAB_ICONS[tab.id] ?? LayoutDashboard;
          return (
            <li key={tab.id} className="shrink-0">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--aipify-focus-ring)] ${
                  active
                    ? "border-2 border-[#16A34A] bg-white text-[color:var(--aipify-text)] shadow-sm"
                    : "border border-[color:var(--aipify-border)] bg-white text-[color:var(--aipify-text-secondary)] hover:border-[color:var(--aipify-companion-purple)]/40 hover:text-[color:var(--aipify-text)]"
                }`}
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#F0EAFE] text-[#7C3AED]">
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                </span>
                {resolveTabLabel(tab, labels)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
