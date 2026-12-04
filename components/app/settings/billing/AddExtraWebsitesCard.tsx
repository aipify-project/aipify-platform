"use client";

import { useState } from "react";
import {
  canShowExtraWebsitePurchaseCta,
  validateExtraWebsiteUrl,
} from "@/lib/kompis-multi-website";
import { Globe, Plus, Trash2 } from "lucide-react";
import Link from "next/link";

export type AddExtraWebsitesCardLabels = {
  title: string;
  subtitle: string;
  discountBadge: string;
  manageSites: string;
  manageSitesHref: string;
  checkoutUnavailable: string;
  orderSetup: string;
  addLine: string;
  removeLine: string;
  urlPlaceholder: string;
  invalidUrl: string;
  duplicateUrl: string;
  currentSite: string;
};

/**
 * Multi-website order form. Purchase stays gated until Agent 1 quote + checkout YES.
 */
export function AddExtraWebsitesCard({
  labels,
  existingHostnames = [],
}: {
  labels: AddExtraWebsitesCardLabels;
  existingHostnames?: string[];
}) {
  const purchaseReady = canShowExtraWebsitePurchaseCta({
    agent1PurchaseAllowed: false,
    quoteReady: false,
  });
  const [urls, setUrls] = useState<string[]>([""]);

  return (
    <section className="overflow-hidden rounded-2xl border border-aipify-border bg-white shadow-sm">
      <div className="flex flex-wrap items-start gap-4 border-b border-aipify-border bg-[var(--app-canvas,#F7F6F3)] px-5 py-4">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#7C3AED] text-white">
          <Globe className="h-5 w-5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-aipify-text">{labels.title}</h3>
            {labels.discountBadge.trim() ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200">
                {labels.discountBadge}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-aipify-text-secondary">{labels.subtitle}</p>
        </div>
      </div>
      <div className="space-y-3 px-5 py-4">
        {existingHostnames.length > 0 ? (
          <ul className="space-y-2">
            {existingHostnames.map((host) => (
              <li
                key={host}
                className="flex items-center gap-2 rounded-xl border border-aipify-border bg-[var(--app-canvas,#F7F6F3)] px-3 py-2 text-sm text-aipify-text"
              >
                <Globe className="h-4 w-4 shrink-0 text-[#7C3AED]" aria-hidden />
                <span className="min-w-0 truncate">{host}</span>
                <span className="ml-auto text-xs text-aipify-text-secondary">{labels.currentSite}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {urls.map((url, index) => {
          const check = validateExtraWebsiteUrl(url, existingHostnames, urls);
          return (
          <div key={`extra-site-${index}`} className="space-y-1">
          <div className="flex gap-2">
            <label className="sr-only" htmlFor={`extra-site-url-${index}`}>
              {labels.urlPlaceholder}
            </label>
            <input
              id={`extra-site-url-${index}`}
              type="url"
              value={url}
              placeholder={labels.urlPlaceholder}
              onChange={(event) => {
                const next = [...urls];
                next[index] = event.target.value;
                setUrls(next);
              }}
              className={`min-h-11 w-full rounded-xl border bg-white px-3 text-sm text-aipify-text ${
                url.trim() && !check.ok ? "border-rose-300" : "border-aipify-border"
              }`}
              aria-invalid={Boolean(url.trim() && !check.ok)}
            />
            {urls.length > 1 ? (
              <button
                type="button"
                className="inline-flex min-h-11 items-center rounded-xl border border-aipify-border px-3 text-sm text-aipify-text-secondary"
                onClick={() => setUrls(urls.filter((_, i) => i !== index))}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
                <span className="sr-only">{labels.removeLine}</span>
              </button>
            ) : null}
          </div>
          {url.trim() && !check.ok && check.reason === "invalid" ? (
            <p className="text-xs text-rose-700">{labels.invalidUrl}</p>
          ) : null}
          {url.trim() && !check.ok && check.reason === "duplicate" ? (
            <p className="text-xs text-rose-700">{labels.duplicateUrl}</p>
          ) : null}
          </div>
        );
        })}
        <button
          type="button"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#7C3AED]"
          onClick={() => setUrls([...urls, ""])}
        >
          <Plus className="h-4 w-4" aria-hidden />
          {labels.addLine}
        </button>
        <div className="flex flex-wrap items-center gap-3 pt-2">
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
      </div>
    </section>
  );
}
