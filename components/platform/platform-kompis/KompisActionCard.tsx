"use client";

import Link from "next/link";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import type { KompisResolvedNavigationAction } from "@/lib/kompis-navigation";
import { trackKompisNavigationAction } from "@/lib/product-analytics/track";

type KompisActionCardProps = {
  action: KompisResolvedNavigationAction;
  openLabel: string;
  surface?: string;
};

export function KompisActionCard({ action, openLabel, surface = "platform" }: KompisActionCardProps) {
  const iconEntry = AIPIFY_ICONS[action.iconId];
  const Icon = iconEntry?.component;
  const Chevron = AIPIFY_ICONS["action.next"]?.component;

  return (
    <Link
      href={action.href}
      onClick={() => {
        trackKompisNavigationAction(action.actionKey, surface);
      }}
      className="group flex min-h-11 w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left shadow-sm outline-offset-2 transition hover:border-violet-300 hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600"
      aria-label={`${openLabel}: ${action.label}`}
    >
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F0EAFE] text-violet-700 ring-1 ring-violet-100">
        {Icon ? <Icon className="size-4" aria-hidden /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-slate-900">{action.label}</span>
        {action.description ? (
          <span className="mt-0.5 block truncate text-[11px] text-slate-500">
            {action.description}
          </span>
        ) : null}
      </span>
      {Chevron ? (
        <Chevron className="size-4 shrink-0 text-slate-400 transition group-hover:text-violet-700" aria-hidden />
      ) : null}
    </Link>
  );
}
