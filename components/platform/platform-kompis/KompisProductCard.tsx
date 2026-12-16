"use client";

import Link from "next/link";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import { AIPIFY_PRODUCT_ICONS } from "@/lib/design/icons/product-icons";
import type { PlatformKompisChatProductCard } from "@/lib/platform-kompis/chat-session";

type KompisProductCardProps = {
  card: PlatformKompisChatProductCard;
  openLabel: string;
  stateLabel: string;
};

function resolveIcon(iconId: string) {
  if (iconId in AIPIFY_PRODUCT_ICONS) {
    return AIPIFY_PRODUCT_ICONS[iconId as keyof typeof AIPIFY_PRODUCT_ICONS]?.component;
  }
  if (iconId in AIPIFY_ICONS) {
    return AIPIFY_ICONS[iconId as keyof typeof AIPIFY_ICONS]?.component;
  }
  return AIPIFY_PRODUCT_ICONS["product.generic"]?.component;
}

export function KompisProductCard({ card, openLabel, stateLabel }: KompisProductCardProps) {
  const Icon = resolveIcon(card.iconId);
  const Chevron = AIPIFY_ICONS["action.next"]?.component;
  const body = (
    <>
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F0EAFE] text-violet-700 ring-1 ring-violet-100">
        {Icon ? <Icon className="size-4" aria-hidden /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-slate-900">{card.title}</span>
        <span className="mt-0.5 block truncate text-[11px] text-slate-500">
          {stateLabel}
          {card.priceLabel ? ` · ${card.priceLabel}` : ""}
        </span>
      </span>
      {card.href && Chevron ? (
        <Chevron className="size-4 shrink-0 text-slate-400 transition group-hover:text-violet-700" aria-hidden />
      ) : null}
    </>
  );

  if (!card.href) {
    return (
      <div className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left shadow-sm">
        {body}
      </div>
    );
  }

  return (
    <Link
      href={card.href}
      className="group flex min-h-11 w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left shadow-sm outline-offset-2 transition hover:border-violet-300 hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600"
      aria-label={`${openLabel}: ${card.title}`}
    >
      {body}
    </Link>
  );
}
