"use client";

import { useState } from "react";
import { Copy, ExternalLink, Link2 } from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";

export type MerchantSellerLinkRow = {
  id: string;
  title: string;
  path: string | null;
  unavailable: string | null;
};

export function SalesPartnerSellerMerchantLinksPanel({
  title,
  body,
  empty,
  copyLabel,
  copiedLabel,
  openLabel,
  generalLabel,
  rows,
}: {
  title: string;
  body: string;
  empty: string;
  copyLabel: string;
  copiedLabel: string;
  openLabel: string;
  generalLabel: string;
  rows: readonly MerchantSellerLinkRow[];
}) {
  const [copied, setCopied] = useState<string | null>(null);

  async function copyPath(path: string, id: string) {
    try {
      const absolute =
        typeof window !== "undefined" && path.startsWith("/")
          ? `${window.location.origin}${path}`
          : path;
      await navigator.clipboard.writeText(absolute);
      setCopied(id);
    } catch {
      setCopied(null);
    }
  }

  return (
    <div className={AppLayoutClasses.sectionGap}>
      <header className="space-y-2">
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-[color:var(--aipify-text-primary)]">
          <Link2 className="h-6 w-6 text-[#7C3AED]" aria-hidden />
          {title}
        </h1>
        <p className="max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">{body}</p>
      </header>
      {rows.length === 0 ? (
        <div className="rounded-2xl border border-[color:var(--aipify-border)] bg-white p-6">
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{empty}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li
              key={row.id}
              className="rounded-2xl border border-[color:var(--aipify-border)] bg-white p-4"
            >
              <p className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
                {row.id === "general" ? generalLabel : row.title}
              </p>
              {row.path ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <code className="block break-all text-sm text-[color:var(--aipify-text-secondary)]">
                    {row.path}
                  </code>
                  <a
                    href={row.path}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[color:var(--aipify-border)] px-3 text-sm font-medium"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden />
                    {openLabel}
                  </a>
                  <button
                    type="button"
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#7C3AED] px-3 text-sm font-medium text-white"
                    onClick={() => void copyPath(row.path!, row.id)}
                  >
                    <Copy className="h-4 w-4" aria-hidden />
                    {copied === row.id ? copiedLabel : copyLabel}
                  </button>
                </div>
              ) : (
                <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
                  {row.unavailable}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
