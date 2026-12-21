"use client";

/**
 * Product import selection UI (Phase B).
 * Uses mock catalog when opened in demo mode — labeled as example, not live.
 */

import { useMemo, useState } from "react";
import { Check, Download, Package } from "lucide-react";
import {
  getCicAdapter,
  type CicImportCandidate,
  type CicProviderId,
} from "@/lib/commerce-integration-center";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type Props = {
  labels: SalesPartnerCommercialLabels;
  providerId: CicProviderId;
  /** Vault-backed connection after OAuth/health — enables live catalog. */
  connectionId?: string | null;
  locale?: string;
};

function formatMoney(minor: number, currency: string, localeHint: string): string {
  const locale = localeHint.trim();
  if (!locale) return `${(minor / 100).toFixed(2)} ${currency}`;
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
    }).format(minor / 100);
  } catch {
    return `${(minor / 100).toFixed(2)} ${currency}`;
  }
}

export function CommerceProductImportPanel({
  labels,
  providerId,
  connectionId = null,
  locale = "",
}: Props) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [items, setItems] = useState<CicImportCandidate[] | null>(null);
  const [evidence, setEvidence] = useState<"mock" | "live" | null>(null);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const adapter = useMemo(() => getCicAdapter(providerId), [providerId]);
  const liveReady = Boolean(connectionId);

  async function loadCatalog() {
    setLoading(true);
    setImportNotice(null);
    try {
      if (liveReady) {
        const res = await fetch(
          "/api/app/sales-partner/commerce-integrations/catalog",
          {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              providerId,
              mode: "live",
              connectionId,
            }),
          },
        );
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          items?: CicImportCandidate[];
          evidence?: "mock" | "live";
          error?: string;
        } | null;
        if (!res.ok || !data?.ok || !Array.isArray(data.items)) {
          setImportNotice(data?.error ?? labels.cicImportBlocked);
          setItems(null);
          setEvidence(null);
          return;
        }
        setItems(data.items);
        setEvidence(data.evidence === "live" ? "live" : null);
        setSelected(new Set());
        return;
      }

      if (!adapter) return;
      const page = await adapter.listProducts({ cursor: null, mode: "mock" });
      setItems(page.items);
      setEvidence(page.evidence);
      setSelected(new Set());
    } finally {
      setLoading(false);
    }
  }

  async function importSelectedAsDrafts() {
    if (selected.size === 0) return;
    setImporting(true);
    setImportNotice(null);
    try {
      const res = await fetch("/api/app/sales-partner/commerce-integrations/import", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerId,
          mode: liveReady && evidence === "live" ? "live" : "mock",
          connectionId: liveReady ? connectionId : undefined,
          selectedExternalIds: [...selected],
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        importedCount?: number;
        autoPublished?: boolean;
        error?: string;
      } | null;
      if (data?.ok) {
        setImportNotice(
          labels.cicImportDraftResult
            .replace("{count}", String(data.importedCount ?? 0))
            .replace(
              "{publish}",
              data.autoPublished ? labels.cicStatusConnected : labels.cicStatusNotConnected,
            ),
        );
        setSelected(new Set());
      } else {
        setImportNotice(data?.error ?? labels.cicImportBlocked);
      }
    } finally {
      setImporting(false);
    }
  }

  const filtered = useMemo(() => {
    if (!items) return [];
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.sku ?? "").toLowerCase().includes(q),
    );
  }, [items, query]);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAllFiltered() {
    setSelected(new Set(filtered.map((p) => `${p.externalProductId}:${p.externalVariantId}`)));
  }

  return (
    <section className="space-y-4 rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-semibold">{labels.cicImportTitle}</h3>
          <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.cicImportBody}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadCatalog()}
          disabled={(!adapter && !liveReady) || loading}
          className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-[color:var(--aipify-companion-purple)]/40 px-3 text-sm font-medium text-[color:var(--aipify-companion-purple)] disabled:opacity-60"
        >
          <Package className="h-4 w-4" aria-hidden />
          {liveReady ? labels.cicImportTitle : labels.cicImportLoadExample}
        </button>
      </div>

      {evidence === "mock" ? (
        <p className="text-xs text-[color:var(--aipify-text-muted)]">
          {labels.cicImportMockNotice}
        </p>
      ) : null}
      {evidence === "live" ? (
        <p className="text-xs text-[color:var(--aipify-text-muted)]">
          {labels.cicImportDraftOnlyHint}
        </p>
      ) : null}

      {items ? (
        <>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={labels.cicImportSearchPlaceholder}
              className="min-h-10 w-full max-w-sm rounded-xl border border-[color:var(--aipify-border)] px-3 text-sm"
              aria-label={labels.cicImportSearchPlaceholder}
            />
            <button
              type="button"
              onClick={selectAllFiltered}
              className="inline-flex min-h-10 items-center rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-sm font-medium"
            >
              {labels.cicImportSelectAll.replace(
                "{count}",
                String(filtered.length),
              )}
            </button>
          </div>

          <ul className="grid gap-3 sm:grid-cols-2">
            {filtered.map((p) => {
              const key = `${p.externalProductId}:${p.externalVariantId}`;
              const isOn = selected.has(key);
              return (
                <li key={key}>
                  <button
                    type="button"
                    onClick={() => toggle(key)}
                    className={`flex w-full items-start gap-3 rounded-xl border bg-white p-3 text-left ${
                      isOn
                        ? "border-2 border-[#16A34A]"
                        : "border-[color:var(--aipify-border)]"
                    }`}
                    aria-pressed={isOn}
                  >
                    <span
                      className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                        isOn
                          ? "border-[#16A34A] bg-[#16A34A] text-white"
                          : "border-[color:var(--aipify-border)]"
                      }`}
                      aria-hidden
                    >
                      {isOn ? <Check className="h-3.5 w-3.5" /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{p.title}</span>
                      <span className="mt-1 block text-xs text-[color:var(--aipify-text-muted)]">
                        {p.sku ?? labels.cicImportNoSku} ·{" "}
                        {formatMoney(p.priceMinor, p.currency, locale)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            disabled={selected.size === 0 || importing}
            onClick={() => void importSelectedAsDrafts()}
            className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-[color:var(--aipify-companion-purple)] px-3 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Download className="h-4 w-4" aria-hidden />
            {labels.cicImportCta.replace("{count}", String(selected.size))}
          </button>
          <p className="text-xs text-[color:var(--aipify-text-muted)]">
            {importNotice ?? labels.cicImportDraftOnlyHint}
          </p>
        </>
      ) : null}
    </section>
  );
}
