"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import {
  labelPublicSellerCertificationStatus,
  labelPublicSellerPartnerStatus,
  type PublicSellerApplicationsLabels,
} from "@/lib/platform/public-seller-applications-labels";
import {
  countPublicSellerApplicationsToReview,
  publicSellerApplicationDetailHref,
  publicSellerCertificationComplete,
} from "@/lib/platform/public-seller-application-review";
import {
  parsePublicSellerApplications,
  publicSellerApplicationMatchesQuery,
  publicSellerApplicationMatchesRef,
  publicSellerPartnerStatusKind,
  type PublicSellerApplicationsView,
} from "@/lib/platform/public-seller-applications-view";
import { formatPlatformDateTimeShort } from "@/lib/platform-presentation-quality/date-time";
import { toBcp47Locale } from "@/lib/platform-presentation-quality/bcp47";

type Phase = "loading" | "ready" | "forbidden" | "error";

type Props = {
  locale: string;
  labels: PublicSellerApplicationsLabels;
  onReviewCount?: (count: number | null) => void;
};

export function PublicSellerApplicationsPanel({ locale, labels, onReviewCount }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const highlightedRef = searchParams.get("application");
  const [phase, setPhase] = useState<Phase>("loading");
  const [view, setView] = useState<PublicSellerApplicationsView | null>(null);
  const [query, setQuery] = useState("");
  const nf = useMemo(() => new Intl.NumberFormat(toBcp47Locale(locale)), [locale]);

  const load = useCallback(async () => {
    setPhase((prev) => (prev === "ready" ? prev : "loading"));
    try {
      const response = await fetch("/api/platform/sellers/public-applications", { cache: "no-store" });
      const body = (await response.json().catch(() => null)) as unknown;
      if (response.status === 401 || response.status === 403) {
        setView(null);
        onReviewCount?.(null);
        setPhase("forbidden");
        return;
      }
      const parsed = parsePublicSellerApplications(body);
      if (!response.ok || !parsed) {
        setView(null);
        onReviewCount?.(null);
        setPhase("error");
        return;
      }
      setView(parsed);
      onReviewCount?.(countPublicSellerApplicationsToReview(parsed.applications));
      setPhase("ready");
    } catch {
      setView(null);
      onReviewCount?.(null);
      setPhase("error");
    }
  }, [onReviewCount]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!highlightedRef || !view) return;
    const match = view.applications.find((row) => publicSellerApplicationMatchesRef(row, highlightedRef));
    if (match) router.replace(publicSellerApplicationDetailHref(match.profileId));
  }, [highlightedRef, router, view]);

  const dateOptions = {
    locale,
    emptyFallback: labels.dateEmpty,
    invalidFallback: labels.dateInvalid,
  };
  const visibleApplications =
    view?.applications.filter((row) => publicSellerApplicationMatchesQuery(row, query)) ?? [];

  return (
    <section className="rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.title}</h2>
          <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">{labels.subtitle}</p>
        </div>
        {phase === "ready" && view ? (
          <p className="text-sm font-semibold tabular-nums text-[color:var(--aipify-text-primary)]">
            {labels.countLabel}: {nf.format(view.total)}
          </p>
        ) : null}
      </div>

      {phase === "loading" ? (
        <div className="mt-6">
          <AipifyLoader centered size="sm" />
        </div>
      ) : null}

      {phase === "forbidden" ? (
        <Notice title={labels.forbiddenTitle} body={labels.forbiddenBody} retryLabel={labels.retry} onRetry={load} />
      ) : null}
      {phase === "error" ? (
        <Notice title={labels.errorTitle} body={labels.errorBody} retryLabel={labels.retry} onRetry={load} />
      ) : null}

      {phase === "ready" && view && view.applications.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)] px-5 py-6">
          <p className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">{labels.emptyTitle}</p>
          <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">{labels.emptyBody}</p>
          <a
            href="https://aipify.ai/growth-partners"
            className="mt-4 inline-flex h-10 items-center rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 text-sm font-semibold text-white"
          >
            {labels.emptyAction}
          </a>
        </div>
      ) : null}

      {phase === "ready" && view && view.applications.length > 0 ? (
        <div className="mt-5 overflow-x-auto">
          <label className="mb-4 block max-w-md text-sm">
            <span className="font-medium">{labels.searchLabel}</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={labels.searchPlaceholder}
              autoComplete="off"
              className="mt-1 w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
            />
          </label>
          {visibleApplications.length === 0 ? (
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.searchEmpty}</p>
          ) : (
          <table className="min-w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-[color:var(--aipify-text-secondary)]">
              <tr>
                <th className="px-3 py-2 font-medium">{labels.colReference}</th>
                <th className="px-3 py-2 font-medium">{labels.colApplicant}</th>
                <th className="px-3 py-2 font-medium">{labels.colCompany}</th>
                <th className="px-3 py-2 font-medium">{labels.colCountry}</th>
                <th className="px-3 py-2 font-medium">{labels.colStatus}</th>
                <th className="px-3 py-2 font-medium">{labels.colCertification}</th>
                <th className="px-3 py-2 font-medium">{labels.colSubmitted}</th>
                <th className="px-3 py-2 font-medium">{labels.openApplication}</th>
              </tr>
            </thead>
            <tbody>
              {visibleApplications.map((row) => {
                const highlighted = publicSellerApplicationMatchesRef(row, highlightedRef);
                const href = publicSellerApplicationDetailHref(row.profileId);
                return (
                  <tr
                    key={row.profileId}
                    id={row.applicationReference ? `application-${row.applicationReference}` : undefined}
                    className={
                      highlighted
                        ? "border-t border-[color:var(--aipify-border)] bg-emerald-50/80 outline outline-2 outline-offset-[-2px] outline-[#16A34A]"
                        : "border-t border-[color:var(--aipify-border)]"
                    }
                  >
                    <td className="px-3 py-3 font-medium text-[color:var(--aipify-text-primary)]">
                      <Link href={href} className="text-[color:var(--aipify-companion-purple)] hover:underline">
                        {row.applicationReference ?? labels.notReported}
                      </Link>
                      {row.customerNumber ? (
                        <span className="mt-1 block text-xs text-[color:var(--aipify-text-secondary)]">
                          {labels.labelCustomerNumber}: {row.customerNumber}
                        </span>
                      ) : null}
                      {highlighted ? (
                        <span className="mt-1 block text-xs font-medium text-emerald-800">{labels.highlighted}</span>
                      ) : null}
                    </td>
                    <td className="px-3 py-3">
                      <span className="block text-[color:var(--aipify-text-primary)]">
                        {row.fullName ?? labels.unnamedApplicant}
                      </span>
                      {row.email ? (
                        <span className="block text-xs text-[color:var(--aipify-text-secondary)]">{row.email}</span>
                      ) : null}
                    </td>
                    <td className="px-3 py-3">{row.companyName ?? labels.notReported}</td>
                    <td className="px-3 py-3">{row.country ?? labels.notReported}</td>
                    <td className="px-3 py-3">
                      <AipifyStatusBadge
                        kind={publicSellerPartnerStatusKind(row.partnerStatus)}
                        label={labelPublicSellerPartnerStatus(labels, row.partnerStatus)}
                      />
                    </td>
                    <td className="px-3 py-3">
                      <AipifyStatusBadge
                        kind={publicSellerCertificationComplete(row.certificationStatus) ? "verified" : "waiting"}
                        label={labelPublicSellerCertificationStatus(labels, row.certificationStatus)}
                      />
                    </td>
                    <td className="px-3 py-3">{formatPlatformDateTimeShort(row.createdAt, dateOptions)}</td>
                    <td className="px-3 py-3">
                      <Link
                        href={href}
                        className="inline-flex h-9 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-semibold text-[color:var(--aipify-text-primary)]"
                      >
                        {labels.openApplication}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          )}
        </div>
      ) : null}

      {phase === "ready" ? (
        <p className="mt-4 text-xs text-[color:var(--aipify-text-secondary)]">
          {view?.privacyNote ?? labels.privacyFallback}
        </p>
      ) : null}
    </section>
  );
}

function Notice({
  title,
  body,
  retryLabel,
  onRetry,
}: {
  title: string;
  body: string;
  retryLabel: string;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-4">
      <p className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">{title}</p>
      <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">{body}</p>
      <button
        type="button"
        onClick={() => void onRetry()}
        className="mt-3 inline-flex h-9 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-semibold"
      >
        {retryLabel}
      </button>
    </div>
  );
}
