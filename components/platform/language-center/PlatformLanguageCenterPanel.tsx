"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { AipifyIcon } from "@/components/ui/aipify-icon";
import { AIPIFY_APP_ICONS } from "@/lib/design/icons/app-icons";
import { PlatformLayoutClasses } from "@/lib/design/platform-layout";
import type { LanguageCenterBundle } from "@/lib/global-language-center/center-bundle-types";
import type { LanguageCenterLabels } from "@/lib/global-language-center/labels";
import {
  LANGUAGE_CENTER_TAB_ICONS,
  parseLanguageCenterTab,
  type LanguageCenterTabId,
} from "@/lib/global-language-center/tabs";

type Props = {
  labels: LanguageCenterLabels;
  locale: string;
};

type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; bundle: LanguageCenterBundle };

const ACTIVE_TAB =
  "inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-900 bg-white ring-2 ring-[#16A34A] shadow-sm";
const IDLE_TAB =
  "inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 bg-white ring-1 ring-slate-200 hover:bg-slate-50";

function statusKind(
  status: string,
): "completed" | "waiting" | "needs_attention" | "information" | "restricted" {
  if (status === "published" || status === "active" || status === "complete") return "completed";
  if (status === "draft" || status === "translation_in_progress" || status === "partial") return "waiting";
  if (status === "disabled" || status === "archived") return "restricted";
  if (status === "ready_for_review" || status === "in_review") return "information";
  if (status === "deviation" || status === "missing") return "needs_attention";
  return "needs_attention";
}

function statusLabel(labels: LanguageCenterLabels, status: string): string {
  return labels.status[status] ?? status;
}

export function PlatformLanguageCenterPanel({ labels, locale }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = parseLanguageCenterTab(searchParams.get("tab"));
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [draftId, setDraftId] = useState("");
  const [draftName, setDraftName] = useState("");
  const [draftNative, setDraftNative] = useState("");
  const [draftBcp47, setDraftBcp47] = useState("");
  const [supportText, setSupportText] = useState("");
  const [supportPreview, setSupportPreview] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const setTab = useCallback(
    (next: LanguageCenterTabId) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("tab", next);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const res = await fetch("/api/platform/language-center", { cache: "no-store" });
      if (!res.ok) {
        setState({ kind: "error", message: labels.error });
        return;
      }
      const bundle = (await res.json()) as LanguageCenterBundle;
      setState({ kind: "ready", bundle });
    } catch {
      setState({ kind: "error", message: labels.error });
    }
  }, [labels.error]);

  useEffect(() => {
    void load();
  }, [load]);

  const postAction = async (action: string, payload: Record<string, unknown> = {}) => {
    setBusy(true);
    setFlash(null);
    try {
      const res = await fetch("/api/platform/language-center", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, payload }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        bundle?: LanguageCenterBundle;
        preview?: { machineViewForStaff: string | null; notes: string[] };
        result?: { status: string };
      };
      if (!res.ok || data.ok === false) {
        setFlash(data.error ?? labels.error);
        return;
      }
      if (data.bundle) setState({ kind: "ready", bundle: data.bundle });
      if (data.preview) {
        setSupportPreview(
          data.preview.machineViewForStaff ?? data.preview.notes.join(" · "),
        );
      }
      if (data.result?.status) setFlash(data.result.status);
      if (action === "create_draft_locale") {
        setShowCreate(false);
        setDraftId("");
        setDraftName("");
        setDraftNative("");
        setDraftBcp47("");
      }
    } catch {
      setFlash(labels.error);
    } finally {
      setBusy(false);
    }
  };

  const filteredLanguages = useMemo(() => {
    if (state.kind !== "ready") return [];
    const q = query.trim().toLowerCase();
    const rows = state.bundle.languages;
    if (!q) return rows;
    return rows.filter(
      (row) =>
        row.id.includes(q) ||
        row.displayName.toLowerCase().includes(q) ||
        row.nativeName.toLowerCase().includes(q) ||
        row.bcp47.toLowerCase().includes(q),
    );
  }, [query, state]);

  if (state.kind === "loading") {
    return (
      <div className={PlatformLayoutClasses.page}>
        <AipifyLoader centered />
        <span className="sr-only">{labels.loading}</span>
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <div className={PlatformLayoutClasses.page}>
        <section className={PlatformLayoutClasses.card}>
          <p className="text-sm text-slate-700">{state.message}</p>
          <button
            type="button"
            className="mt-4 rounded-lg bg-[#7C3AED] px-3 py-2 text-sm font-medium text-white"
            onClick={() => void load()}
          >
            {labels.retry}
          </button>
        </section>
      </div>
    );
  }

  const { bundle } = state;
  const publishedCount = bundle.languages.filter((l) => l.status === "published").length;
  const draftCount = bundle.languages.filter((l) => l.status === "draft").length;
  const marketCount = bundle.markets.filter((m) => m.publishStatus === "published").length;
  const missingTotal = bundle.coverage.totalsByLocale.reduce((s, r) => s + r.missingKeys, 0);
  const governance = bundle.governance;

  return (
    <div className={PlatformLayoutClasses.page}>
      <header className={PlatformLayoutClasses.pageHeader}>
        <h1 className={PlatformLayoutClasses.pageTitle}>{labels.title}</h1>
        <p className={PlatformLayoutClasses.pageSubtitle}>{labels.subtitle}</p>
        <p className="mt-2 text-sm text-slate-500">{labels.principle}</p>
        <p className="mt-1 text-xs text-slate-500">
          {labels.lastChecked}: {new Date(bundle.generatedAt).toLocaleString(locale)}
        </p>
      </header>

      <div className={PlatformLayoutClasses.metricGrid}>
        {[
          { label: labels.metrics.activeLanguages, value: String(publishedCount) },
          { label: labels.metrics.draftLanguages, value: String(draftCount) },
          { label: labels.metrics.publishedMarkets, value: String(marketCount) },
          { label: labels.metrics.missingKeys, value: String(missingTotal) },
          {
            label: labels.metrics.surfacesWithDeviation,
            value: String(governance.totals.surfacesWithDeviation),
          },
          {
            label: labels.metrics.englishLeaks,
            value: String(governance.totals.englishLeakHits),
          },
        ].map((metric) => (
          <section key={metric.label} className={PlatformLayoutClasses.card}>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              {metric.label}
            </p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{metric.value}</p>
          </section>
        ))}
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label={labels.title}>
        {(Object.keys(labels.tabs) as LanguageCenterTabId[]).map((id) => {
          const iconKey = LANGUAGE_CENTER_TAB_ICONS[id];
          const icon = AIPIFY_APP_ICONS[iconKey];
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={tab === id ? ACTIVE_TAB : IDLE_TAB}
              onClick={() => setTab(id)}
            >
              {icon ? <AipifyIcon icon={icon} size={16} /> : null}
              {labels.tabs[id]}
            </button>
          );
        })}
      </div>

      {flash ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {flash}
        </p>
      ) : null}

      {tab === "languages" ? (
        <section className={PlatformLayoutClasses.card}>
          <div className="flex flex-wrap items-center gap-3">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={labels.searchPlaceholder}
              className="min-w-[220px] flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={busy}
              className="rounded-lg bg-[#7C3AED] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
              onClick={() => setShowCreate((v) => !v)}
            >
              {labels.addLanguage}
            </button>
          </div>
          <p className="mt-3 text-xs text-slate-500">{labels.persistenceNote}</p>

          {showCreate ? (
            <div className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 sm:grid-cols-2">
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">{labels.localeId}</span>
                <input
                  value={draftId}
                  onChange={(e) => setDraftId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2"
                  placeholder="fi"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">{labels.bcp47}</span>
                <input
                  value={draftBcp47}
                  onChange={(e) => setDraftBcp47(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2"
                  placeholder="fi-FI"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">{labels.displayName}</span>
                <input
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">{labels.nativeName}</span>
                <input
                  value={draftNative}
                  onChange={(e) => setDraftNative(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2"
                />
              </label>
              <div className="flex gap-2 sm:col-span-2">
                <button
                  type="button"
                  disabled={busy}
                  className="rounded-lg bg-[#7C3AED] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                  onClick={() =>
                    void postAction("create_draft_locale", {
                      id: draftId,
                      displayName: draftName,
                      nativeName: draftNative || draftName,
                      bcp47: draftBcp47 || draftId,
                    })
                  }
                >
                  {labels.saveDraft}
                </button>
                <button
                  type="button"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  onClick={() => setShowCreate(false)}
                >
                  {labels.cancel}
                </button>
              </div>
            </div>
          ) : null}

          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-2 py-2">{labels.columns.language}</th>
                  <th className="px-2 py-2">{labels.columns.direction}</th>
                  <th className="px-2 py-2">{labels.columns.companion}</th>
                  <th className="px-2 py-2">{labels.columns.status}</th>
                  <th className="px-2 py-2">{labels.columns.completeness}</th>
                </tr>
              </thead>
              <tbody>
                {filteredLanguages.map((row) => {
                  const coverage = bundle.coverage.totalsByLocale.find(
                    (c) => c.localeId === row.id,
                  );
                  return (
                    <tr key={row.id} className="border-t border-slate-100">
                      <td className="px-2 py-3">
                        <div className="flex items-center gap-2">
                          {row.flagSrc ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={row.flagSrc} alt="" className="h-4 w-6 rounded-sm object-cover" />
                          ) : (
                            <AipifyIcon icon={AIPIFY_APP_ICONS["nav.website"]} size={16} />
                          )}
                          <div>
                            <p className="font-medium text-slate-900">{row.nativeNameUppercase}</p>
                            <p className="text-xs text-slate-500">
                              {row.displayName} · {row.bcp47}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-3 uppercase text-slate-700">{row.direction}</td>
                      <td className="px-2 py-3 text-slate-700">{row.companionProductName}</td>
                      <td className="px-2 py-3">
                        <AipifyStatusBadge
                          kind={statusKind(row.status)}
                          label={statusLabel(labels, row.status)}
                        />
                      </td>
                      <td className="px-2 py-3 text-slate-700">
                        {coverage ? `${coverage.completenessPct.toFixed(2)} %` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {tab === "governance" ? (
        <section className={PlatformLayoutClasses.card}>
          <h2 className="text-lg font-semibold text-slate-900">{labels.governance.title}</h2>
          <p className="mt-1 text-sm text-slate-600">{labels.governance.subtitle}</p>
          <p className="mt-2 text-xs text-slate-500">
            {labels.governance.presentationContract}: {governance.presentationContractId}
          </p>

          <h3 className="mt-5 text-sm font-semibold text-slate-900">
            {labels.governance.surfacesTitle}
          </h3>
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-2 py-2">{labels.columns.coverage}</th>
                  <th className="px-2 py-2">{labels.columns.status}</th>
                  <th className="px-2 py-2">{labels.governance.missingKeys}</th>
                  <th className="px-2 py-2">{labels.governance.englishLeaks}</th>
                </tr>
              </thead>
              <tbody>
                {governance.surfaces.map((surface) => (
                  <tr key={surface.id} className="border-t border-slate-100">
                    <td className="px-2 py-3 font-medium text-slate-900">
                      {labels.governance.surfaces[surface.id] ?? surface.id}
                    </td>
                    <td className="px-2 py-3">
                      <AipifyStatusBadge
                        kind={statusKind(surface.status)}
                        label={statusLabel(labels, surface.status)}
                      />
                    </td>
                    <td className="px-2 py-3 text-slate-700">{surface.missingKeys}</td>
                    <td className="px-2 py-3 text-slate-700">{surface.englishLeakHits}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 className="mt-6 text-sm font-semibold text-slate-900">
            {labels.governance.leaksTitle}
          </h3>
          {governance.englishLeaks.length === 0 ? (
            <p className="mt-2 text-sm text-slate-600">{labels.governance.noLeaks}</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {governance.englishLeaks.slice(0, 20).map((hit) => (
                <li
                  key={`${hit.localeId}:${hit.namespace}:${hit.path}`}
                  className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-sm text-slate-700"
                >
                  <span className="font-medium text-slate-900">
                    {hit.localeId} · {hit.surfaceId}
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500">
                    {hit.namespace}.{hit.path}
                  </span>
                  <span className="mt-1 block">{hit.sample}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {tab === "translations" ? (
        <section className={PlatformLayoutClasses.card}>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              className="rounded-lg bg-[#7C3AED] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
              onClick={() => void postAction("refresh_coverage")}
            >
              {labels.refreshCoverage}
            </button>
            <button
              type="button"
              disabled={busy}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:opacity-50"
              onClick={() => void postAction("mock_translate_missing", { targetLocaleId: "no" })}
            >
              {labels.mockTranslate}
            </button>
          </div>
          <p className="mt-2 text-xs text-amber-800">{labels.paidBlocked}</p>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-2 py-2">{labels.columns.language}</th>
                  <th className="px-2 py-2">{labels.columns.coverage}</th>
                  <th className="px-2 py-2">{labels.columns.missing}</th>
                  <th className="px-2 py-2">{labels.columns.completeness}</th>
                </tr>
              </thead>
              <tbody>
                {bundle.coverage.totalsByLocale.map((row) => (
                  <tr key={row.localeId} className="border-t border-slate-100">
                    <td className="px-2 py-3 font-medium text-slate-900">{row.localeId}</td>
                    <td className="px-2 py-3 text-slate-700">
                      {row.presentKeys} / {row.baselineKeys}
                    </td>
                    <td className="px-2 py-3 text-slate-700">{row.missingKeys}</td>
                    <td className="px-2 py-3 text-slate-700">
                      {row.completenessPct.toFixed(2)} %
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <h2 className="text-sm font-semibold text-slate-900">{labels.supportPreview}</h2>
            <label className="mt-3 block text-sm">
              <span className="mb-1 block text-slate-600">{labels.originalMessage}</span>
              <textarea
                value={supportText}
                onChange={(e) => setSupportText(e.target.value)}
                rows={3}
                className="w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </label>
            <button
              type="button"
              disabled={busy || !supportText.trim()}
              className="mt-3 rounded-lg bg-[#7C3AED] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
              onClick={() =>
                void postAction("preview_bilingual_support", {
                  originalText: supportText,
                  staffUiLocale: locale,
                  recipientPreferredLocale: "en",
                })
              }
            >
              {labels.runPreview}
            </button>
            {supportPreview ? (
              <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{supportPreview}</p>
            ) : null}
          </div>
        </section>
      ) : null}

      {tab === "markets_seo" ? (
        <section className={PlatformLayoutClasses.card}>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              className="rounded-lg bg-[#7C3AED] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
              onClick={() => void postAction("check_seo_readiness")}
            >
              {labels.checkSeo}
            </button>
          </div>
          <p className="mt-2 text-xs text-amber-800">{labels.gscBlocked}</p>
          <p className="mt-1 text-xs text-amber-800">{labels.migrationBlocked}</p>
          <p className="mt-1 text-xs text-slate-600">
            {labels.paidBlocked} · est. ${bundle.translationProvider.estimatedUsdPer1000.toFixed(2)} / 1000
            entries ({bundle.translationProvider.models[0]?.providerModelId})
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-slate-600">
            {bundle.gsc.setupInstructions.slice(0, 3).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-2 py-2">{labels.columns.market}</th>
                  <th className="px-2 py-2">{labels.columns.urlPrefix}</th>
                  <th className="px-2 py-2">{labels.columns.hreflang}</th>
                  <th className="px-2 py-2">{labels.columns.sitemap}</th>
                  <th className="px-2 py-2">{labels.columns.gsc}</th>
                  <th className="px-2 py-2">{labels.columns.status}</th>
                </tr>
              </thead>
              <tbody>
                {bundle.seo.rows.map((row) => (
                  <tr key={row.marketId} className="border-t border-slate-100">
                    <td className="px-2 py-3 font-medium text-slate-900">{row.marketId}</td>
                    <td className="px-2 py-3 text-slate-700">
                      /{row.urlPrefix}
                      {row.proposedUrlPrefix && row.proposedUrlPrefix !== row.urlPrefix
                        ? ` → /${row.proposedUrlPrefix}`
                        : ""}
                    </td>
                    <td className="px-2 py-3 text-slate-700">{row.hreflangTag}</td>
                    <td className="px-2 py-3 text-slate-700">
                      <AipifyStatusBadge
                        kind={row.sitemapEligible ? "completed" : "waiting"}
                        label={row.sitemapEligible ? labels.status.published : labels.status.draft}
                      />
                    </td>
                    <td className="px-2 py-3 text-slate-700">{labels.gscBlocked}</td>
                    <td className="px-2 py-3">
                      <AipifyStatusBadge
                        kind={row.migrationBlocked ? "needs_attention" : "completed"}
                        label={
                          row.migrationBlocked
                            ? labels.migrationBlocked
                            : labels.status.published
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {tab === "history" ? (
        <section className={PlatformLayoutClasses.card}>
          {bundle.history.length === 0 ? (
            <p className="text-sm text-slate-600">{labels.empty}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-2 py-2">{labels.columns.time}</th>
                    <th className="px-2 py-2">{labels.columns.action}</th>
                    <th className="px-2 py-2">{labels.columns.detail}</th>
                    <th className="px-2 py-2">{labels.columns.cost}</th>
                  </tr>
                </thead>
                <tbody>
                  {bundle.history.map((event) => (
                    <tr key={event.id} className="border-t border-slate-100">
                      <td className="px-2 py-3 text-slate-700">
                        {new Date(event.at).toLocaleString(locale)}
                      </td>
                      <td className="px-2 py-3 font-medium text-slate-900">{event.action}</td>
                      <td className="px-2 py-3 text-slate-700">{event.detail}</td>
                      <td className="px-2 py-3 text-slate-700">
                        {(event.costMinor / 100).toFixed(2)} {event.currency}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
