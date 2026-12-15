"use client";

import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";
import type { GrowWithAipifyModel } from "@/lib/sales-partner-commercial-product/grow-with-aipify";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type Props = {
  labels: SalesPartnerCommercialLabels;
  model: GrowWithAipifyModel;
};

function resolveItemCopy(
  labels: SalesPartnerCommercialLabels,
  key: string,
): string {
  const map = labels.growItems;
  return map[key] ?? key;
}

function actionLabel(
  labels: SalesPartnerCommercialLabels,
  action: GrowWithAipifyModel["recommendations"][number]["action"],
): string | null {
  if (action === "open") return labels.growActionOpen;
  if (action === "learn_more") return labels.growActionLearnMore;
  if (action === "upgrade") return labels.growActionUpgrade;
  return null;
}

/**
 * Compact Grow with Aipify strip for Sales Partner overview.
 * No popups, no forced upgrade, no fabricated prices.
 */
export function SalesPartnerGrowWithAipifyPanel({ labels, model }: Props) {
  const title =
    model.titleKey === "titleOwner" ? labels.growTitleOwner : labels.growTitleSeller;
  const lead = model.leadKey === "leadOwner" ? labels.growLeadOwner : labels.growLeadSeller;

  if (model.recommendations.length === 0) {
    return (
      <section
        className="rounded-2xl border border-[#E7E8F7] bg-white px-5 py-5 shadow-sm"
        aria-labelledby="sp-grow-title"
      >
        <p className="text-xs font-semibold uppercase tracking-wide text-[#7C3AED]">
          {labels.growSlogan}
        </p>
        <h2 id="sp-grow-title" className="mt-2 text-lg font-semibold text-[#172033]">
          {title}
        </h2>
        <p className="mt-2 text-sm text-[#64748B]">{labels.growEmpty}</p>
      </section>
    );
  }

  return (
    <section
      className="rounded-2xl border border-[#E7E8F7] bg-gradient-to-br from-[#F6F7FF] via-white to-[#FBFBFE] px-5 py-5 shadow-sm"
      aria-labelledby="sp-grow-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#7C3AED]">
            {labels.growSlogan}
          </p>
          <h2 id="sp-grow-title" className="mt-2 flex items-center gap-2 text-lg font-semibold text-[#172033]">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]">
              <Sparkles className="h-4 w-4" aria-hidden />
            </span>
            {title}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#64748B]">{lead}</p>
        </div>
      </div>

      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
        {model.recommendations.map((item) => {
          const cta = actionLabel(labels, item.action);
          const priceHint = item.priceHintKey
            ? resolveItemCopy(labels, item.priceHintKey)
            : null;
          return (
            <li
              key={item.id}
              className="flex min-h-[132px] flex-col rounded-xl border border-[#E7E8F7] bg-white px-4 py-4"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-[#172033]">
                  {resolveItemCopy(labels, item.titleKey)}
                </p>
                {item.comingSoon ? (
                  <span className="shrink-0 rounded-full bg-[#F0EAFE] px-2 py-0.5 text-[11px] font-medium text-[#6D28D9]">
                    {labels.growComingSoon}
                  </span>
                ) : null}
              </div>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-[#64748B]">
                {resolveItemCopy(labels, item.benefitKey)}
              </p>
              {priceHint ? (
                <p className="mt-2 text-xs font-medium text-[#475569]">{priceHint}</p>
              ) : null}
              {cta && item.href ? (
                <Link
                  href={item.href}
                  className="mt-3 inline-flex min-h-11 items-center gap-1.5 self-start rounded-xl px-3 text-sm font-semibold text-[#7C3AED] transition hover:bg-[#F0EAFE] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DDD6FE]"
                >
                  {cta}
                  <ArrowUpRight className="h-4 w-4" aria-hidden />
                </Link>
              ) : null}
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-xs text-[#94A3B8]">{labels.growKompisHint}</p>
    </section>
  );
}
