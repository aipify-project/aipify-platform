"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import type { PlatformKompisHubLabels } from "@/lib/platform-kompis/labels";

const TABS = [
  {
    id: "overview",
    href: "/platform/kompis-ai",
    match: (path: string) => path.startsWith("/platform/kompis-ai"),
    icon: "nav.help" as const,
  },
  {
    id: "knowledge",
    href: "/platform/knowledge/evolution-center",
    match: (path: string) => path.startsWith("/platform/knowledge"),
    icon: "nav.knowledge" as const,
  },
  {
    id: "communication",
    href: "/platform/communications",
    match: (path: string) => path.startsWith("/platform/communications"),
    icon: "comm.messages" as const,
  },
  {
    id: "insight",
    href: "/platform/knowledge/evolution-center",
    match: () => false,
    icon: "sales.analytics" as const,
  },
  {
    id: "models",
    href: "/platform/kompis-ai",
    match: () => false,
    icon: "system.health" as const,
  },
  {
    id: "settings",
    href: "/platform/settings",
    match: (path: string) => path.startsWith("/platform/settings"),
    icon: "nav.settings" as const,
  },
] as const;

type PlatformKompisHubShellProps = {
  labels: PlatformKompisHubLabels;
  children: React.ReactNode;
};

export function PlatformKompisHubShell({ labels, children }: PlatformKompisHubShellProps) {
  const pathname = usePathname() || "";
  const HelpIcon = AIPIFY_ICONS["nav.help"].component;

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <div className="flex items-center gap-2">
          <HelpIcon className="size-5 text-violet-700" aria-hidden />
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{labels.title}</h1>
        </div>
        <p className="max-w-3xl text-sm text-slate-600">{labels.subtitle}</p>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label={labels.title}>
        {TABS.map((tab) => {
          const active = tab.match(pathname);
          const Icon = AIPIFY_ICONS[tab.icon].component;
          const label = labels.tabs[tab.id];
          return (
            <Link
              key={tab.id}
              href={tab.href}
              className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${
                active
                  ? "border-emerald-500 bg-emerald-50 text-emerald-900 outline outline-1 outline-emerald-500"
                  : "border-slate-200 bg-white text-slate-700 hover:border-violet-300"
              }`}
              aria-current={active ? "page" : undefined}
            >
              <Icon className="size-4" aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>

      <div>{children}</div>
    </div>
  );
}
