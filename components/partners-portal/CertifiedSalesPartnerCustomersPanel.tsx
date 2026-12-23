"use client";

import { useEffect, useMemo, useState } from "react";
import { cspProductDisplayNameMap } from "@/lib/certified-sales-partner/product-catalog-display";
import { sellerRegisterProductDisplayName } from "@/lib/marketing-materials/product-names";
import {
  CSP_COMMISSION_QUALIFICATIONS,
  cspPaidPeriodProgress,
  deriveCspCommissionQualification,
  deriveCspReferralWindowStatus,
  filterCspCustomerRows,
  parseCspAttributedCustomerRows,
  parseCspCustomerRows,
  uniqueCspCurrencies,
  uniqueCspProductKeys,
  type CspCommissionQualification,
  type CspCustomerRow,
  type CspLeadRow,
  type CspReferralWindowStatus,
} from "@/lib/certified-sales-partner/partner-leads-customers";
import {
  CARD,
  EmptyState,
  ErrorState,
  formatDate,
  formatMoney,
  lookup,
  Pill,
  TD,
  TH,
  type CspStatusLabels,
} from "./CertifiedSalesPartnerPortalPanels";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { GuidedEmptyState, SalesExperienceHero } from "./sales-experience";
import { useCspPortal } from "./CertifiedSalesPartnerWorkspacePanel";
import { CspPortalUnavailableFallback } from "./CspPortalSessionProvider";
import { readCspResponse } from "@/lib/certified-sales-partner/ui-support";
import { CspCampaignProductCombobox } from "./CspCampaignProductCombobox";
import { useSellerCompanyScope } from "@/components/app/sales-partner-commercial/use-seller-company-scope";
import {
  SellerCompanyScopeBar,
  type SellerCompanyScopeLabels,
} from "@/components/app/sales-partner-commercial/SellerCompanyScopeBar";
import type { SellerAuthorizedCompany } from "@/lib/sales-partner-commercial-product/seller-company-nav";

export type CspCustomersLabels = {
  title: string;
  intro: string;
  qualificationNote: string;
  attributionTitle: string;
  attributionIntro: string;
  attributionWindowCol: string;
  attributionStatusCol: string;
  attributionOpen: string;
  attributionExpired: string;
  attributionUnknown: string;
  attributionDurationNote: string;
  attributionNoSaleYet: string;
  attributionEmpty: string;
  searchLabel: string;
  searchPlaceholder: string;
  filterLabel: string;
  filterAll: string;
  productFilterLabel?: string;
  productFilterAll?: string;
  dateFromLabel?: string;
  dateToLabel?: string;
  currencyFilterLabel?: string;
  currencyFilterAll?: string;
  qualification: CspStatusLabels;
  /** Sale status labels (reused from the sales list). */
  saleStatus: CspStatusLabels;
  productCol: string;
  unknownProduct: string;
  statusCol: string;
  qualificationCol: string;
  periodsCol: string;
  /** Template with {paid} and {required}. Kept for older label bundles. */
  periodsValue: string;
  periodsUnknown: string;
  commissionCol: string;
  commissionPending: string;
  registeredCol: string;
  confirmedCol: string;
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

/** Mine kunder — the partner's own attributed customers (qualified sales) and commission status. */
export function CertifiedSalesPartnerCustomersPanel({
  labels,
  locale,
  guide,
  emptyModel,
  hideHeader = false,
  companies = [],
  companyScopeLabels,
  merchantScopeUnavailable,
}: {
  labels: CspCustomersLabels;
  locale: string;
  guide?: import("./sales-experience").SalesHeroModel;
  emptyModel?: import("./sales-experience").EmptyStateModel;
  hideHeader?: boolean;
  companies?: SellerAuthorizedCompany[];
  companyScopeLabels?: SellerCompanyScopeLabels;
  merchantScopeUnavailable?: string;
}) {
  const portal = useCspPortal();
  const productNames = useMemo(() => cspProductDisplayNameMap(locale), [locale]);
  const [query, setQuery] = useState("");
  const [qualification, setQualification] = useState<CspCommissionQualification | "all">("all");
  const [productKey, setProductKey] = useState<string>("all");
  const { companyId, setCompanyId, merchantScope } = useSellerCompanyScope(companies);
  const [currency, setCurrency] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [reloadNonce, setReloadNonce] = useState(0);
  const [state, setState] = useState<
    | { phase: "loading" }
    | { phase: "error" }
    | { phase: "ready"; rows: CspCustomerRow[]; attributed: CspLeadRow[] }
  >({ phase: "loading" });
  const reload = () => setReloadNonce((n) => n + 1);

  useEffect(() => {
    if (portal === null) return;
    let cancelled = false;
    setState({ phase: "loading" });
    (async () => {
      try {
        const res = await fetch("/api/certified-sales-partner/customers", { cache: "no-store" });
        const outcome = await readCspResponse(res);
        if (cancelled) return;
        if (outcome.kind !== "ready") {
          setState({ phase: "error" });
          return;
        }
        setState({
          phase: "ready",
          rows: parseCspCustomerRows(outcome.body),
          attributed: parseCspAttributedCustomerRows(outcome.body),
        });
      } catch {
        if (!cancelled) setState({ phase: "error" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [portal, reloadNonce]);

  const rows = state.phase === "ready" ? state.rows : [];
  const attributed = state.phase === "ready" ? state.attributed : [];
  const visible = useMemo(
    () =>
      filterCspCustomerRows(rows, {
        query,
        qualification,
        productKey,
        currency,
        dateFrom,
        dateTo,
        productNames,
        qualificationLabels: labels.qualification as Partial<Record<CspCommissionQualification, string>>,
        statusLabels: labels.saleStatus,
      }),
    [rows, query, qualification, productKey, currency, dateFrom, dateTo, productNames, labels.qualification, labels.saleStatus],
  );
  const productKeys = useMemo(() => uniqueCspProductKeys(rows), [rows]);
  const currencies = useMemo(() => uniqueCspCurrencies(rows), [rows]);
  if (!portal) return <CspPortalUnavailableFallback />;

  const filtering =
    query.trim() !== "" || qualification !== "all" || productKey !== "all" || currency !== "all" || dateFrom !== "" || dateTo !== "";

  return (
    <div className="space-y-5">
      {guide ? <SalesExperienceHero hero={guide} /> : null}
    <section className={CARD} aria-labelledby={hideHeader ? undefined : "csp-customers-title"}>
      {hideHeader ? null : (
        <>
          <h2 id="csp-customers-title" className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">
            {labels.title}
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">{labels.intro}</p>
        </>
      )}
      <p className="mt-2 max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">{labels.qualificationNote}</p>
      <p className="mt-2 max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">{labels.attributionDurationNote}</p>
      {companyScopeLabels ? (
        <div className="mt-4">
          <SellerCompanyScopeBar
            companies={companies}
            value={companyId}
            onChange={(next) => {
              setCompanyId(next);
              setProductKey("all");
              setCurrency("all");
            }}
            labels={companyScopeLabels}
          />
        </div>
      ) : null}
      {merchantScope ? (
        <p className="mt-4 text-sm text-[color:var(--aipify-text-secondary)]">
          {merchantScopeUnavailable ?? labels.loadError}
        </p>
      ) : null}

      <div className="mt-4">
        {state.phase === "loading" && !merchantScope ? <AipifyLoader centered /> : null}
        {state.phase === "error" && !merchantScope ? <ErrorState message={labels.loadError} retry={labels.retry} onRetry={reload} /> : null}

        {state.phase === "ready" && attributed.length > 0 && !merchantScope ? (
          <div className="mb-5 space-y-3">
            <h3 className="text-base font-semibold text-[color:var(--aipify-text-primary)]">{labels.attributionTitle}</h3>
            <p className="max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">{labels.attributionIntro}</p>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[color:var(--aipify-border)]">
                <thead>
                  <tr>
                    <th className={TH}>{labels.registeredCol}</th>
                    <th className={TH}>{labels.attributionWindowCol}</th>
                    <th className={TH}>{labels.attributionStatusCol}</th>
                    <th className={TH}>{labels.productCol}</th>
                    <th className={TH}>{labels.statusCol}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[color:var(--aipify-border)]">
                  {attributed.map((row, index) => {
                    const windowStatus: CspReferralWindowStatus = deriveCspReferralWindowStatus(row.windowExpiresAt);
                    const windowLabel =
                      windowStatus === "open"
                        ? labels.attributionOpen
                        : windowStatus === "expired"
                          ? labels.attributionExpired
                          : labels.attributionUnknown;
                    return (
                      <tr key={row.id ?? index}>
                        <td className={TD}>{formatDate(row.attributedAt, locale, false, labels.unavailable)}</td>
                        <td className={TD}>{formatDate(row.windowExpiresAt, locale, false, labels.unavailable)}</td>
                        <td className={TD}>
                          <Pill kind={windowStatus === "open" ? "ok" : windowStatus === "expired" ? "warn" : "info"}>
                            {windowLabel}
                          </Pill>
                        </td>
                        <td className={TD}>
                          {(row.productKey &&
                            (productNames[row.productKey] ??
                              sellerRegisterProductDisplayName(row.productKey, locale, labels.unknownProduct))) ||
                            labels.attributionNoSaleYet}
                        </td>
                        <td className={TD}>
                          {row.saleStatus ? lookup(labels.saleStatus, row.saleStatus) : labels.attributionNoSaleYet}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {state.phase === "ready" && rows.length === 0 && attributed.length === 0 && !merchantScope ? (
          emptyModel ? (
            <GuidedEmptyState model={emptyModel} />
          ) : (
            <EmptyState title={labels.emptyTitle} body={labels.emptyBody} cta={labels.emptyCta} href="/app/sales-partner/links" />
          )
        ) : null}

        {state.phase === "ready" && rows.length === 0 && attributed.length > 0 && !merchantScope ? (
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.attributionEmpty}</p>
        ) : null}

        {state.phase === "ready" && rows.length > 0 && !merchantScope ? (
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
              <CspCampaignProductCombobox
                value={qualification}
                options={[
                  { id: "all", label: labels.filterAll },
                  ...CSP_COMMISSION_QUALIFICATIONS.map((key) => ({
                    id: key,
                    label: lookup(labels.qualification, key),
                  })),
                ]}
                onChange={(next) => setQualification(next as CspCommissionQualification | "all")}
                label={labels.filterLabel}
                placeholder={labels.filterAll}
                searchLabel={companyScopeLabels?.search ?? labels.searchLabel}
                noMatchLabel={companyScopeLabels?.noMatch ?? labels.noMatchTitle}
                listLabel={labels.filterLabel}
              />
              <CspCampaignProductCombobox
                value={productKey}
                options={[
                  { id: "all", label: labels.productFilterAll ?? labels.filterAll },
                  ...productKeys.map((key) => ({
                    id: key,
                    label: productNames[key] ?? sellerRegisterProductDisplayName(key, locale, labels.unknownProduct),
                  })),
                ]}
                onChange={setProductKey}
                label={labels.productFilterLabel ?? labels.productCol}
                placeholder={labels.productFilterAll ?? labels.filterAll}
                searchLabel={companyScopeLabels?.search ?? labels.searchLabel}
                noMatchLabel={companyScopeLabels?.noMatch ?? labels.noMatchTitle}
                listLabel={labels.productFilterLabel ?? labels.productCol}
              />
              <CspCampaignProductCombobox
                value={currency}
                options={[
                  { id: "all", label: labels.currencyFilterAll ?? labels.filterAll },
                  ...currencies.map((key) => ({ id: key, label: key })),
                ]}
                onChange={setCurrency}
                label={labels.currencyFilterLabel ?? labels.commissionCol}
                placeholder={labels.currencyFilterAll ?? labels.filterAll}
                searchLabel={companyScopeLabels?.search ?? labels.searchLabel}
                noMatchLabel={companyScopeLabels?.noMatch ?? labels.noMatchTitle}
                listLabel={labels.currencyFilterLabel ?? labels.commissionCol}
              />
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
                {labels.dateToLabel ?? labels.confirmedCol}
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
                      setQualification("all");
                      setProductKey("all");
                      setCurrency("all");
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
                      <th className={TH}>{labels.productCol}</th>
                      <th className={TH}>{labels.statusCol}</th>
                      <th className={TH}>{labels.qualificationCol}</th>
                      <th className={TH}>{labels.periodsCol}</th>
                      <th className={TH}>{labels.commissionCol}</th>
                      <th className={TH}>{labels.registeredCol}</th>
                      <th className={TH}>{labels.confirmedCol}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[color:var(--aipify-border)]">
                    {visible.map((row, index) => {
                      const qual = deriveCspCommissionQualification(row.status);
                      const progress = cspPaidPeriodProgress(row.paidPeriodsCount);
                      const showAmount =
                        qual === "qualified" && row.snapshotAmount !== null && row.snapshotCurrency !== null;
                      return (
                        <tr key={row.id ?? index}>
                          <td className={TD}>
                            {(row.productKey &&
                              (productNames[row.productKey] ??
                                sellerRegisterProductDisplayName(row.productKey, locale, labels.unknownProduct))) ||
                              labels.unknownProduct}
                          </td>
                          <td className={TD}>{lookup(labels.saleStatus, row.status)}</td>
                          <td className={TD}>
                            <Pill kind={qual === "qualified" ? "ok" : qual === "not_qualified" ? "warn" : "info"}>
                              {lookup(labels.qualification, qual)}
                            </Pill>
                          </td>
                          <td className={TD}>
                            {progress ? String(progress.paid) : labels.periodsUnknown}
                          </td>
                          <td className={TD}>
                            {showAmount
                              ? formatMoney(row.snapshotAmount as number, row.snapshotCurrency as string, locale)
                              : labels.commissionPending}
                          </td>
                          <td className={TD}>{formatDate(row.attributedAt, locale, false, labels.unavailable)}</td>
                          <td className={TD}>{formatDate(row.firstConfirmedAt, locale, false, labels.unavailable)}</td>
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
