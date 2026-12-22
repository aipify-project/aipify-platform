"use client";

import { useMemo, useState } from "react";
import { cspProductDisplayNameMap } from "@/lib/certified-sales-partner/product-catalog-display";
import { sellerRegisterProductDisplayName } from "@/lib/marketing-materials/product-names";
import {
  CSP_LEAD_STAGES,
  deriveCspLeadStage,
  filterCspLeadRows,
  parseCspLeadRows,
  uniqueCspProductKeys,
  type CspLeadRow,
  type CspLeadStage,
} from "@/lib/certified-sales-partner/partner-leads-customers";
import {
  CARD,
  EmptyState,
  ErrorState,
  formatDate,
  lookup,
  Pill,
  TD,
  TH,
  useCspList,
  type CspStatusLabels,
} from "./CertifiedSalesPartnerPortalPanels";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { GuidedEmptyState, SalesExperienceHero } from "./sales-experience";
import { useCspPortal } from "./CertifiedSalesPartnerWorkspacePanel";
import { CspPortalUnavailableFallback } from "./CspPortalSessionProvider";

export type CspLeadsLabels = {
  title: string;
  intro: string;
  searchLabel: string;
  searchPlaceholder: string;
  filterLabel: string;
  filterAll: string;
  productFilterLabel?: string;
  productFilterAll?: string;
  dateFromLabel?: string;
  dateToLabel?: string;
  stage: CspStatusLabels;
  channels: CspStatusLabels;
  /** Sale status labels (reused from the sales list). */
  saleStatus: CspStatusLabels;
  linkCol: string;
  channelCol: string;
  stageCol: string;
  productCol: string;
  unknownProduct: string;
  registeredCol: string;
  expiresCol: string;
  noSaleYet: string;
  /** Template with {shown} and {total}. */
  resultCount: string;
  emptyTitle: string;
  emptyBody: string;
  emptyCta: string;
  noMatchTitle: string;
  noMatchBody: string;
  clearFilters: string;
  loadError: string;
  retry: string;
  privacyNote: string;
  unavailable: string;
};

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

const INPUT =
  "w-full rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] px-3 py-2 text-sm text-[color:var(--aipify-text-primary)]";

/** Leads page — the partner's own attributed registrations. No customer identity is shown. */
export function CertifiedSalesPartnerLeadsPanel({
  labels,
  locale,
  guide,
  emptyModel,
  hideHeader = false,
}: {
  labels: CspLeadsLabels;
  locale: string;
  guide?: import("./sales-experience").SalesHeroModel;
  emptyModel?: import("./sales-experience").EmptyStateModel;
  hideHeader?: boolean;
}) {
  const portal = useCspPortal();
  const productNames = useMemo(() => cspProductDisplayNameMap(locale), [locale]);
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState<CspLeadStage | "all">("all");
  const [productKey, setProductKey] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const { state, reload } = useCspList<CspLeadRow>(
    "/api/certified-sales-partner/leads",
    parseCspLeadRows,
    portal !== null,
  );

  const now = useMemo(() => new Date(), [state]);
  const rows = state.phase === "ready" ? state.rows : [];
  const visible = useMemo(
    () =>
      filterCspLeadRows(rows, {
        query,
        stage,
        productKey,
        dateFrom,
        dateTo,
        now,
        productNames,
        channelLabels: labels.channels,
        stageLabels: labels.stage as Partial<Record<CspLeadStage, string>>,
      }),
    [rows, query, stage, productKey, dateFrom, dateTo, now, productNames, labels.channels, labels.stage],
  );
  const productKeys = useMemo(() => uniqueCspProductKeys(rows), [rows]);
  if (!portal) return <CspPortalUnavailableFallback />;

  const filtering = query.trim() !== "" || stage !== "all" || productKey !== "all" || dateFrom !== "" || dateTo !== "";

  return (
    <div className="space-y-5">
      {guide ? <SalesExperienceHero hero={guide} /> : null}
    <section className={CARD} aria-labelledby={hideHeader ? undefined : "csp-leads-title"}>
      {hideHeader ? null : (
        <>
          <h2 id="csp-leads-title" className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">
            {labels.title}
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">{labels.intro}</p>
        </>
      )}

      <div className="mt-4">
        {state.phase === "loading" ? <AipifyLoader centered /> : null}
        {state.phase === "error" ? <ErrorState message={labels.loadError} retry={labels.retry} onRetry={reload} /> : null}

        {state.phase === "ready" && rows.length === 0 ? (
          emptyModel ? (
            <GuidedEmptyState model={emptyModel} />
          ) : (
            <EmptyState title={labels.emptyTitle} body={labels.emptyBody} cta={labels.emptyCta} href="/app/sales-partner/links" />
          )
        ) : null}

        {state.phase === "ready" && rows.length > 0 ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <label className="block text-sm font-medium text-[color:var(--aipify-text-primary)]">
                {labels.searchLabel}
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={labels.searchPlaceholder}
                  className={`${INPUT} mt-1`}
                />
              </label>
              <label className="block text-sm font-medium text-[color:var(--aipify-text-primary)]">
                {labels.filterLabel}
                <select
                  value={stage}
                  onChange={(event) => setStage(event.target.value as CspLeadStage | "all")}
                  className={`${INPUT} mt-1 [color-scheme:light]`}
                >
                  <option value="all">{labels.filterAll}</option>
                  {CSP_LEAD_STAGES.map((key) => (
                    <option key={key} value={key}>
                      {lookup(labels.stage, key)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium text-[color:var(--aipify-text-primary)]">
                {labels.productFilterLabel ?? labels.productCol}
                <select
                  value={productKey}
                  onChange={(event) => setProductKey(event.target.value)}
                  className={`${INPUT} mt-1 [color-scheme:light]`}
                >
                  <option value="all">{labels.productFilterAll ?? labels.filterAll}</option>
                  {productKeys.map((key) => (
                    <option key={key} value={key}>
                      {productNames[key] ?? sellerRegisterProductDisplayName(key, locale, labels.unknownProduct)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium text-[color:var(--aipify-text-primary)]">
                {labels.dateFromLabel ?? labels.registeredCol}
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(event) => setDateFrom(event.target.value)}
                  className={`${INPUT} mt-1 [color-scheme:light]`}
                />
              </label>
              <label className="block text-sm font-medium text-[color:var(--aipify-text-primary)]">
                {labels.dateToLabel ?? labels.registeredCol}
                <input
                  type="date"
                  value={dateTo}
                  onChange={(event) => setDateTo(event.target.value)}
                  className={`${INPUT} mt-1 [color-scheme:light]`}
                />
              </label>
            </div>

            <p className="text-xs text-[color:var(--aipify-text-muted)]" role="status">
              {fill(labels.resultCount, { shown: visible.length, total: rows.length })}
            </p>

            {visible.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[color:var(--aipify-border-strong)] p-6 text-center">
                <h3 className="text-base font-semibold text-[color:var(--aipify-text-primary)]">{labels.noMatchTitle}</h3>
                <p className="mx-auto mt-2 max-w-xl text-sm text-[color:var(--aipify-text-secondary)]">{labels.noMatchBody}</p>
                {filtering ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setStage("all");
                      setProductKey("all");
                      setDateFrom("");
                      setDateTo("");
                    }}
                    className="mt-4 text-sm font-semibold text-[color:var(--aipify-companion-purple)]"
                  >
                    {labels.clearFilters}
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-[color:var(--aipify-border)]">
                  <thead>
                    <tr>
                      <th className={TH}>{labels.registeredCol}</th>
                      <th className={TH}>{labels.stageCol}</th>
                      <th className={TH}>{labels.productCol}</th>
                      <th className={TH}>{labels.linkCol}</th>
                      <th className={TH}>{labels.channelCol}</th>
                      <th className={TH}>{labels.expiresCol}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[color:var(--aipify-border)]">
                    {visible.map((row, index) => {
                      const rowStage = deriveCspLeadStage(row, now);
                      return (
                        <tr key={row.id ?? index}>
                          <td className={TD}>{formatDate(row.registeredAt ?? row.attributedAt, locale, false, labels.unavailable)}</td>
                          <td className={TD}>
                            <Pill kind={rowStage === "converted" ? "ok" : rowStage === "window_expired" ? "warn" : "info"}>
                              {lookup(labels.stage, rowStage)}
                            </Pill>
                          </td>
                          <td className={TD}>
                            {row.productKey ? (
                              <>
                                {productNames[row.productKey] ??
                                  sellerRegisterProductDisplayName(row.productKey, locale, labels.unknownProduct)}
                                {row.saleStatus ? (
                                  <span className="block text-xs text-[color:var(--aipify-text-muted)]">
                                    {lookup(labels.saleStatus, row.saleStatus)}
                                  </span>
                                ) : null}
                              </>
                            ) : (
                              labels.noSaleYet
                            )}
                          </td>
                          <td className={`${TD} font-mono`}>{row.linkCode ?? labels.unavailable}</td>
                          <td className={TD}>{row.channel ? lookup(labels.channels, row.channel) : labels.unavailable}</td>
                          <td className={TD}>{formatDate(row.windowExpiresAt, locale, false, labels.unavailable)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.privacyNote}</p>
          </div>
        ) : null}
      </div>
    </section>
    </div>
  );
}
