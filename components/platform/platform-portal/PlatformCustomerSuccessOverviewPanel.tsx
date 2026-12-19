"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { formatPlatformDateTimeFull } from "@/lib/platform-presentation-quality";
import type { AipifyStatusKind } from "@/lib/design/status-system";
import type {
  PlatformCustomerSuccessCustomer,
  PlatformCustomerSuccessLabels,
  PlatformCustomerSuccessOverview,
  PlatformCustomerSuccessStatus,
} from "@/lib/platform-portal/customer-success";
import {
  filterCustomerSuccessCustomers,
  primarySuccessReasonCode,
  successStatusVariant,
} from "@/lib/platform-portal/customer-success";
import {
  classifyCustomerSuccessRecord,
  classifyCustomerSuspension,
} from "@/lib/platform-portal/customer-success-classification";

type PanelProps = {
  labels: PlatformCustomerSuccessLabels;
  locale: string;
};

type MetricVariant = "neutral" | "info" | "success" | "warning" | "danger" | "muted";

const METRIC_VARIANT_STYLES: Record<
  MetricVariant,
  { card: string; label: string; value: string }
> = {
  neutral: {
    card: "border-slate-200 bg-slate-50/80 dark:border-slate-700 dark:bg-slate-900/50",
    label: "text-slate-500 dark:text-slate-400",
    value: "text-slate-900 dark:text-slate-100",
  },
  info: {
    card: "border-violet-200/90 bg-violet-50/70 dark:border-violet-800/70 dark:bg-violet-950/35",
    label: "text-violet-800/80 dark:text-violet-300/90",
    value: "text-violet-950 dark:text-violet-50",
  },
  success: {
    card: "border-emerald-200/90 bg-emerald-50/70 dark:border-emerald-800/70 dark:bg-emerald-950/35",
    label: "text-emerald-800/80 dark:text-emerald-300/90",
    value: "text-emerald-950 dark:text-emerald-50",
  },
  warning: {
    card: "border-amber-200/90 bg-amber-50/70 dark:border-amber-800/70 dark:bg-amber-950/35",
    label: "text-amber-800/80 dark:text-amber-300/90",
    value: "text-amber-950 dark:text-amber-50",
  },
  danger: {
    card: "border-rose-200/90 bg-rose-50/70 dark:border-rose-800/70 dark:bg-rose-950/35",
    label: "text-rose-800/80 dark:text-rose-300/90",
    value: "text-rose-950 dark:text-rose-50",
  },
  muted: {
    card: "border-slate-200 bg-slate-50/60 dark:border-slate-700 dark:bg-slate-900/40",
    label: "text-slate-500 dark:text-slate-400",
    value: "text-slate-700 dark:text-slate-300",
  },
};

function variantToKind(variant: MetricVariant): AipifyStatusKind {
  switch (variant) {
    case "success":
      return "verified";
    case "warning":
      return "needs_attention";
    case "danger":
      return "not_allowed";
    case "info":
      return "information";
    case "muted":
      return "waiting";
    default:
      return "information";
  }
}

function MetricCard({
  label,
  value,
  variant = "neutral",
  statusLabel,
}: {
  label: string;
  value: string | number;
  variant?: MetricVariant;
  statusLabel: string;
}) {
  const styles = METRIC_VARIANT_STYLES[variant];
  return (
    <div
      className={`flex h-full flex-col rounded-xl border px-4 py-3.5 shadow-sm ${styles.card}`}
      data-variant={variant}
    >
      <div className="flex items-start justify-between gap-3">
        <dt className={`text-xs font-medium uppercase tracking-wide ${styles.label}`}>{label}</dt>
        <AipifyStatusBadge kind={variantToKind(variant)} label={statusLabel} />
      </div>
      <dd className={`mt-2 text-2xl font-semibold tabular-nums tracking-tight ${styles.value}`}>
        {value}
      </dd>
    </div>
  );
}

function StatusBadge({ label, variant }: { label: string; variant: MetricVariant }) {
  return <AipifyStatusBadge kind={variantToKind(variant)} label={label} />;
}

function formatTemplate(template: string, count: number): string {
  return template.replace("{count}", String(count));
}

function mapLookup(
  value: string | null | undefined,
  map: Record<string, string>,
  fallback: string,
): string {
  if (!value) return fallback;
  const key = value.trim().toLowerCase();
  return map[key] ?? map[value.trim()] ?? fallback;
}

function formatGeneratedAt(value: string, locale: string): string {
  return formatPlatformDateTimeFull(value, {
    locale,
    emptyFallback: "—",
    invalidFallback: "—",
  });
}

export function PlatformCustomerSuccessOverviewPanel({ labels, locale }: PanelProps) {
  const [overview, setOverview] = useState<PlatformCustomerSuccessOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<PlatformCustomerSuccessStatus | "all">("all");
  const [agreementFilter, setAgreementFilter] = useState("all");
  const [licenseFilter, setLicenseFilter] = useState("all");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [countryFilter, setCountryFilter] = useState("all");
  const [suspensionFilter, setSuspensionFilter] = useState<
    "all" | "customer_suspended" | "not_suspended" | "unknown"
  >("all");
  const [recordClassFilter, setRecordClassFilter] = useState<
    "all" | "operating" | "real" | "test" | "internal" | "unclassified"
  >("operating");

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20_000);
    try {
      const response = await fetch("/api/platform-portal/customer-success", {
        method: "GET",
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (!response.ok) {
        setError(true);
        setOverview(null);
        return;
      }
      const payload = (await response.json()) as PlatformCustomerSuccessOverview;
      setOverview(payload);
    } catch {
      setError(true);
      setOverview(null);
    } finally {
      window.clearTimeout(timeout);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!overview) return [];
    return filterCustomerSuccessCustomers(overview.customers, {
      query,
      status: statusFilter,
      agreementStatus: agreementFilter,
      licenseStatus: licenseFilter,
      serviceStatus: serviceFilter,
      countryCode: countryFilter,
      suspensionCategory: suspensionFilter,
      recordClass: recordClassFilter,
    });
  }, [
    overview,
    query,
    statusFilter,
    agreementFilter,
    licenseFilter,
    serviceFilter,
    countryFilter,
    suspensionFilter,
    recordClassFilter,
  ]);

  const visibleMetrics = useMemo(() => {
    return {
      totalCustomers: filtered.length,
      healthyCustomers: filtered.filter((c) => c.successStatus === "healthy").length,
      attentionCustomers: filtered.filter((c) => c.successStatus === "attention").length,
      criticalCustomers: filtered.filter((c) => c.successStatus === "critical").length,
      incompleteCustomers: filtered.filter((c) => c.successStatus === "incomplete").length,
    };
  }, [filtered]);

  const agreementOptions = useMemo(() => {
    const values = new Set<string>();
    for (const customer of overview?.customers ?? []) {
      if (customer.agreement.status) values.add(customer.agreement.status.toLowerCase());
    }
    return Array.from(values).sort();
  }, [overview]);

  const licenseOptions = useMemo(() => {
    const values = new Set<string>();
    for (const customer of overview?.customers ?? []) {
      if (customer.license.primaryStatus) {
        values.add(customer.license.primaryStatus.toLowerCase());
      }
    }
    return Array.from(values).sort();
  }, [overview]);

  const serviceOptions = useMemo(() => {
    const values = new Set<string>();
    for (const customer of overview?.customers ?? []) {
      if (customer.services.websiteKompisStatus) {
        values.add(customer.services.websiteKompisStatus.toLowerCase());
      }
    }
    return Array.from(values).sort();
  }, [overview]);

  const countryOptions = useMemo(() => {
    const values = new Set<string>();
    for (const customer of overview?.customers ?? []) {
      if (customer.countryCode) values.add(customer.countryCode.toUpperCase());
    }
    return Array.from(values).sort();
  }, [overview]);

  const hasActiveFilters =
    query.trim().length > 0 ||
    statusFilter !== "all" ||
    agreementFilter !== "all" ||
    licenseFilter !== "all" ||
    serviceFilter !== "all" ||
    countryFilter !== "all" ||
    suspensionFilter !== "all" ||
    recordClassFilter !== "operating";

  function resetFilters() {
    setQuery("");
    setStatusFilter("all");
    setAgreementFilter("all");
    setLicenseFilter("all");
    setServiceFilter("all");
    setCountryFilter("all");
    setSuspensionFilter("all");
    setRecordClassFilter("operating");
  }

  function renderCustomerRow(customer: PlatformCustomerSuccessCustomer) {
    const statusVariant = successStatusVariant(customer.successStatus);
    const primaryReason = primarySuccessReasonCode(customer);
    const primaryReasonLabel =
      labels.reasonCodes[primaryReason] ?? labels.reasonCodes.status_unknown;
    const otherReasons = customer.successReasonCodes.filter((code) => code !== primaryReason);
    const allReasonsTitle = customer.successReasonCodes
      .map((code) => labels.reasonCodes[code] ?? code)
      .join(" · ");

    const agreementStatusLabel = mapLookup(
      customer.agreement.status,
      labels.agreementStatuses,
      labels.notAvailable,
    );
    const durationLabel = customer.agreement.duration
      ? mapLookup(customer.agreement.duration, labels.durationLabels, customer.agreement.duration)
      : null;
    const setupLabel = mapLookup(
      customer.license.provisioningStatus,
      labels.setupStatuses,
      labels.notAvailable,
    );
    const serviceLabel = mapLookup(
      customer.services.websiteKompisStatus,
      labels.serviceStatuses,
      labels.notAvailable,
    );
    const serviceTitle = labels.wkSetupSignalNote;
    const recordClass = classifyCustomerSuccessRecord({
      customerKey: customer.customerKey,
      companyName: customer.companyName,
      organizationNumber: customer.organizationNumber,
      primaryDomain: customer.domains.primaryDomain,
      lifecycleStatus: customer.lifecycleStatus,
    });
    const suspension = classifyCustomerSuspension({
      lifecycleStatus: customer.lifecycleStatus,
      agreementStatus: customer.agreement.status,
      reasonCodes: customer.successReasonCodes,
    });
    const verifiedServiceCount =
      customer.services.websiteKompisStatus === "active"
        ? Math.max(1, customer.services.activeCount > 0 ? 1 : 0)
        : customer.services.activeCount > 0 &&
            customer.services.websiteKompisStatus
          ? customer.services.activeCount
          : null;

    return (
      <tr
        key={customer.customerId}
        className="border-b border-slate-100 last:border-0 hover:bg-slate-50/80 dark:border-slate-800 dark:hover:bg-slate-900/40"
      >
        <td className="px-4 py-3 align-top">
          <div className="min-w-0">
            <div className="truncate font-medium text-slate-900 dark:text-slate-100">
              {customer.companyName}
            </div>
            <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
              {customer.customerKey}
              {customer.countryCode ? ` · ${customer.countryCode}` : ""}
              {" · "}
              {labels.recordClassLabels[recordClass] ?? recordClass}
              {suspension === "customer_suspended"
                ? ` · ${labels.filterSuspensionCustomer}`
                : ""}
            </div>
          </div>
        </td>
        <td className="px-4 py-3 align-top">
          <div className="space-y-1">
            <StatusBadge
              label={labels.successStatuses[customer.successStatus]}
              variant={statusVariant}
            />
            <p className="max-w-[16rem] text-xs text-slate-600 dark:text-slate-300" title={allReasonsTitle}>
              {primaryReasonLabel}
              {otherReasons.length > 0
                ? ` · ${formatTemplate(labels.moreReasons, otherReasons.length)}`
                : ""}
            </p>
          </div>
        </td>
        <td className="px-4 py-3 align-top text-sm text-slate-700 dark:text-slate-200">
          <div>{agreementStatusLabel}</div>
          {durationLabel ? (
            <div className="text-xs text-slate-500 dark:text-slate-400">{durationLabel}</div>
          ) : null}
          {customer.agreement.trialEndsAt ? (
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {formatGeneratedAt(customer.agreement.trialEndsAt, locale)}
            </div>
          ) : null}
        </td>
        <td className="px-4 py-3 align-top text-sm text-slate-700 dark:text-slate-200">
          <div>
            {customer.license.activeCount > 0 ? labels.licenseActive : labels.licenseMissing}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">{setupLabel}</div>
        </td>
        <td className="px-4 py-3 align-top text-sm text-slate-700 dark:text-slate-200">
          <div>{formatTemplate(labels.domainsCount, customer.domains.count)}</div>
          {customer.domains.count > 0 ? (
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {formatTemplate(labels.verifiedCount, customer.domains.verifiedCount)}
            </div>
          ) : null}
        </td>
        <td className="px-4 py-3 align-top text-sm text-slate-700 dark:text-slate-200">
          <div>{formatTemplate(labels.installationsCount, customer.installations.count)}</div>
          {customer.installations.revokedCount > 0 ? (
            <div className="text-xs font-medium text-rose-700 dark:text-rose-300">
              {formatTemplate(labels.revokedHighlight, customer.installations.revokedCount)}
            </div>
          ) : null}
        </td>
        <td className="px-4 py-3 align-top text-sm text-slate-700 dark:text-slate-200">
          <div title={labels.servicesMetricNote}>
            {verifiedServiceCount == null
              ? labels.servicesUnavailable
              : formatTemplate(labels.servicesCount, verifiedServiceCount)}
          </div>
          <div
            className="text-xs text-slate-500 dark:text-slate-400"
            title={serviceTitle}
          >
            {labels.websiteKompis}: {serviceLabel}
          </div>
        </td>
        <td className="px-4 py-3 align-top text-sm tabular-nums text-slate-700 dark:text-slate-200">
          {customer.registeredUsers == null
            ? labels.notAvailable
            : customer.registeredUsers}
        </td>
        <td className="px-4 py-3 align-top">
          <Link
            href={`/platform/customers/${customer.customerId}`}
            className="inline-flex rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 transition hover:border-violet-300 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-violet-500 dark:hover:text-violet-200"
          >
            {labels.openCustomer}
          </Link>
        </td>
      </tr>
    );
  }

  return (
    <div className="w-full max-w-none space-y-6" data-theme-support="light-dark">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          {labels.title}
        </h1>
        <p className="max-w-3xl text-sm text-slate-600 dark:text-slate-300">{labels.subtitle}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {labels.lastChecked}
          {": "}
          {overview ? formatGeneratedAt(overview.generatedAt, locale) : "—"}
        </p>
      </header>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard
          label={labels.kpiTotal}
          value={
            overview
              ? visibleMetrics.totalCustomers
              : loading
                ? "—"
                : labels.notAvailable
          }
          variant={error || !overview ? "muted" : "neutral"}
          statusLabel={error || !overview ? labels.notAvailable : labels.kpiTotal}
        />
        <MetricCard
          label={labels.kpiHealthy}
          value={
            overview
              ? visibleMetrics.healthyCustomers
              : loading
                ? "—"
                : labels.notAvailable
          }
          variant={error || !overview ? "muted" : "success"}
          statusLabel={error || !overview ? labels.notAvailable : labels.kpiHealthy}
        />
        <MetricCard
          label={labels.kpiAttention}
          value={
            overview
              ? visibleMetrics.attentionCustomers
              : loading
                ? "—"
                : labels.notAvailable
          }
          variant={error || !overview ? "muted" : "warning"}
          statusLabel={error || !overview ? labels.notAvailable : labels.kpiAttention}
        />
        <MetricCard
          label={labels.kpiCritical}
          value={
            overview
              ? visibleMetrics.criticalCustomers
              : loading
                ? "—"
                : labels.notAvailable
          }
          variant={error || !overview ? "muted" : "danger"}
          statusLabel={error || !overview ? labels.notAvailable : labels.kpiCritical}
        />
        <MetricCard
          label={labels.kpiIncomplete}
          value={
            overview
              ? visibleMetrics.incompleteCustomers
              : loading
                ? "—"
                : labels.notAvailable
          }
          variant={error || !overview ? "muted" : "info"}
          statusLabel={error || !overview ? labels.notAvailable : labels.kpiIncomplete}
        />
      </dl>

      <section className="space-y-3" aria-label={labels.title}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap">
            <label className="min-w-[14rem] flex-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="sr-only">{labels.searchPlaceholder}</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={labels.searchPlaceholder}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-violet-500 focus:ring-2 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="sr-only">{labels.filterAll}</span>
              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value as PlatformCustomerSuccessStatus | "all")
                }
                className="mt-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="all">{labels.filterAll}</option>
                <option value="healthy">{labels.filterHealthy}</option>
                <option value="attention">{labels.filterAttention}</option>
                <option value="critical">{labels.filterCritical}</option>
                <option value="incomplete">{labels.filterIncomplete}</option>
                <option value="unknown">{labels.filterUnknown}</option>
              </select>
            </label>
            {agreementOptions.length > 0 ? (
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                <span className="sr-only">{labels.filterAgreement}</span>
                <select
                  value={agreementFilter}
                  onChange={(event) => setAgreementFilter(event.target.value)}
                  className="mt-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="all">{labels.filterAgreement}</option>
                  {agreementOptions.map((value) => (
                    <option key={value} value={value}>
                      {mapLookup(value, labels.agreementStatuses, value)}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {licenseOptions.length > 0 ? (
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                <span className="sr-only">{labels.filterLicense}</span>
                <select
                  value={licenseFilter}
                  onChange={(event) => setLicenseFilter(event.target.value)}
                  className="mt-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="all">{labels.filterLicense}</option>
                  {licenseOptions.map((value) => (
                    <option key={value} value={value}>
                      {mapLookup(value, labels.licenseStatuses, value)}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {serviceOptions.length > 0 ? (
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                <span className="sr-only">{labels.filterService}</span>
                <select
                  value={serviceFilter}
                  onChange={(event) => setServiceFilter(event.target.value)}
                  className="mt-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="all">{labels.filterService}</option>
                  {serviceOptions.map((value) => (
                    <option key={value} value={value}>
                      {mapLookup(value, labels.serviceStatuses, value)}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {countryOptions.length > 0 ? (
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                <span className="sr-only">{labels.filterCountry}</span>
                <select
                  value={countryFilter}
                  onChange={(event) => setCountryFilter(event.target.value)}
                  className="mt-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="all">{labels.filterCountry}</option>
                  {countryOptions.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="sr-only">{labels.filterSuspension}</span>
              <select
                value={suspensionFilter}
                onChange={(event) =>
                  setSuspensionFilter(
                    event.target.value as
                      | "all"
                      | "customer_suspended"
                      | "not_suspended"
                      | "unknown",
                  )
                }
                className="mt-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="all">{labels.filterSuspensionAll}</option>
                <option value="customer_suspended">{labels.filterSuspensionCustomer}</option>
                <option value="not_suspended">{labels.filterSuspensionNot}</option>
                <option value="unknown">{labels.filterSuspensionUnknown}</option>
              </select>
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="sr-only">{labels.filterRecordClass}</span>
              <select
                value={recordClassFilter}
                onChange={(event) =>
                  setRecordClassFilter(
                    event.target.value as
                      | "all"
                      | "operating"
                      | "real"
                      | "test"
                      | "internal"
                      | "unclassified",
                  )
                }
                className="mt-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="operating">{labels.filterRecordClassOperating}</option>
                <option value="all">{labels.filterRecordClassAll}</option>
                <option value="real">{labels.filterRecordClassReal}</option>
                <option value="test">{labels.filterRecordClassTest}</option>
                <option value="internal">{labels.filterRecordClassInternal}</option>
                <option value="unclassified">{labels.filterRecordClassUnclassified}</option>
              </select>
            </label>
          </div>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {labels.clearFilters}
            </button>
          ) : null}
        </div>

        {loading ? (
          <div
            className="flex min-h-[240px] w-full items-center justify-center"
            role="status"
            aria-live="polite"
          >
            <AipifyLoader centered className="!w-auto !bg-transparent" />
          </div>
        ) : null}

        {!loading && error ? (
          <div
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-6 dark:border-rose-900 dark:bg-rose-950/40"
            role="alert"
          >
            <h2 className="text-base font-semibold text-rose-900 dark:text-rose-100">
              {labels.errorTitle}
            </h2>
            <p className="mt-1 text-sm text-rose-800 dark:text-rose-200">{labels.errorDescription}</p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-4 rounded-lg bg-rose-700 px-3 py-2 text-sm font-medium text-white hover:bg-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
            >
              {labels.retry}
            </button>
          </div>
        ) : null}

        {!loading && !error && overview && overview.customers.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center dark:border-slate-700 dark:bg-slate-900">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {labels.emptyTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {labels.emptyDescription}
            </p>
          </div>
        ) : null}

        {!loading && !error && overview && overview.customers.length > 0 && filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center dark:border-slate-700 dark:bg-slate-900">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {labels.filteredEmptyTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {labels.filteredEmptyDescription}
            </p>
          </div>
        ) : null}

        {!loading && !error && filtered.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
            <table className="min-w-full divide-y divide-slate-200 text-left dark:divide-slate-700">
              <thead className="bg-slate-50 dark:bg-slate-900/70">
                <tr>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {labels.columnCustomer}
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {labels.columnStatus}
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {labels.columnAgreement}
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {labels.columnLicenseSetup}
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {labels.columnDomains}
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {labels.columnInstallations}
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {labels.columnServices}
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {labels.columnUsers}
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {labels.columnFollowUp}
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-slate-950">{filtered.map(renderCustomerRow)}</tbody>
            </table>
          </div>
        ) : null}
      </section>
    </div>
  );
}
