"use client";

import { canShowExtraWebsitePurchaseCta } from "@/lib/kompis-multi-website";
import { Globe } from "lucide-react";
import Link from "next/link";

export type AddExtraWebsitesCardLabels = {
  title: string;
  subtitle: string;
  discountBadge: string;
  manageSites: string;
  manageSitesHref: string;
  checkoutUnavailable: string;
  orderSetup: string;
};

/**
 * Approved multi-website upsell chrome (V8).
 * Purchase stays gated until Agent 1 quote + checkout YES.
 */
export function AddExtraWebsitesCard({ labels }: { labels: AddExtraWebsitesCardLabels }) {
  const purchaseReady = canShowExtraWebsitePurchaseCta({
    agent1PurchaseAllowed: false,
    quoteReady: false,
  });

  return (
    <section className="overflow-hidden rounded-2xl border border-aipify-border bg-white shadow-sm">
      <div className="flex flex-wrap items-start gap-4 border-b border-aipify-border bg-[var(--app-canvas,#F7F6F3)] px-5 py-4">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#7C3AED] text-white">
          <Globe className="h-5 w-5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-aipify-text">{labels.title}</h3>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200">
              {labels.discountBadge}
            </span>
          </div>
          <p className="mt-1 text-sm text-aipify-text-secondary">{labels.subtitle}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 px-5 py-4">
        <Link
          href={labels.manageSitesHref}
          className="inline-flex items-center rounded-xl border border-aipify-border bg-white px-4 py-2.5 text-sm font-medium text-aipify-text hover:bg-aipify-canvas"
        >
          {labels.manageSites}
        </Link>
        {purchaseReady ? (
          <button
            type="button"
            className="inline-flex flex-1 items-center justify-center rounded-xl bg-[#7C3AED] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#6D28D9] sm:flex-none"
          >
            {labels.orderSetup}
          </button>
        ) : (
          <p className="text-sm text-aipify-text-secondary">{labels.checkoutUnavailable}</p>
        )}
      </div>
    </section>
  );
}
