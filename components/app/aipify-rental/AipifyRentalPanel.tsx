"use client";

import { useCallback, useEffect, useState } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import type { AipifyRentalLabels } from "@/lib/aipify-rental-engine/labels";
import type { AipifyRentalSection } from "@/lib/aipify-rental-engine/config";
import type { RentalCenterRow } from "@/lib/aipify-rental-engine/fixture-center";
import type { AipifyRentalCenterV6 } from "@/lib/aipify-booking-rental/v6/rental-center";

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className={AppLayoutClasses.card}>
      <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">{label}</dt>
      <dd className="mt-2 text-2xl font-semibold text-zinc-900">{value}</dd>
    </div>
  );
}

function ItemCard({
  title,
  summary,
  badge,
}: {
  title: string;
  summary?: string;
  badge?: string;
}) {
  return (
    <div className="rounded-xl border border-aipify-border bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-semibold text-zinc-900">{title}</p>
        {badge ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700">
            <span aria-hidden>✓</span>
            {badge.replace(/_/g, " ")}
          </span>
        ) : null}
      </div>
      {summary ? <p className="mt-2 text-sm text-zinc-600">{summary}</p> : null}
    </div>
  );
}

function pickRows(center: AipifyRentalCenterV6, section: AipifyRentalSection): RentalCenterRow[] {
  switch (section) {
    case "calendar":
      return center.calendarBlocks;
    case "reservations":
      return center.reservations;
    case "assets":
      return center.assets;
    case "handover":
      return center.handover;
    case "maintenance":
      return center.maintenance;
    case "payments":
      return center.payments;
    case "policies":
      return center.policies;
    case "reports":
      return center.reports;
    case "connect":
      return center.connect;
    default:
      return [];
  }
}

export function AipifyRentalPanel({
  labels,
  activeSection,
}: {
  labels: AipifyRentalLabels;
  activeSection: AipifyRentalSection;
}) {
  const [center, setCenter] = useState<AipifyRentalCenterV6 | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/rental/center?section=${activeSection}`);
    if (res.ok) {
      setCenter((await res.json()) as AipifyRentalCenterV6);
    } else {
      setCenter(null);
    }
    setLoading(false);
  }, [activeSection]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !center) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <AipifyLoader centered />
        <span className="sr-only">{labels.loading}</span>
      </div>
    );
  }

  if (!center?.found) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-950">
        <p className="font-medium">{labels.empty}</p>
      </div>
    );
  }

  const rows = pickRows(center, activeSection);
  const entitlementLabel = center.entitlementActive
    ? labels.status.confirmed
    : labels.status.draft;

  return (
    <div className={AppLayoutClasses.sectionGap}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-zinc-600">{labels.principle}</p>
          <p className="mt-1 text-sm text-zinc-500">{labels.privacyNote}</p>
          <p className="mt-1 text-sm text-zinc-500">{labels.merchantPaymentNote}</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="h-12 rounded-lg border border-zinc-300 px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
        >
          {labels.refresh}
        </button>
      </div>

      {activeSection === "overview" ? (
        <>
          <dl className={AppLayoutClasses.metricGrid}>
            <StatCard
              label={labels.stats.activeReservations}
              value={center.stats.activeReservations}
            />
            <StatCard label={labels.stats.assets} value={center.stats.assets} />
            <StatCard label={labels.stats.returnDue} value={center.stats.returnDue} />
            <StatCard label={labels.stats.maintenance} value={center.stats.maintenance} />
            <StatCard
              label={labels.stats.capacityUsed}
              value={`${center.capacityUsed} / ${center.capacityMax}`}
            />
          </dl>

          <section className={AppLayoutClasses.card}>
            <h2 className="text-lg font-semibold text-zinc-900">{labels.capacityTitle}</h2>
            <p className="mt-2 text-sm text-zinc-600">
              {center.tierLabel} · {entitlementLabel} · {center.runtimeMode}
            </p>
          </section>

          <section className={AppLayoutClasses.card}>
            <h2 className="text-lg font-semibold text-zinc-900">
              {labels.companionRecommendations}
            </h2>
            <ul className="mt-4 space-y-3">
              {center.companionInsights.map((insight) => (
                <li key={insight.observation} className="rounded-xl border border-aipify-border p-4">
                  <p className="font-medium text-zinc-900">{insight.observation}</p>
                  <p className="mt-1 text-sm text-zinc-600">{insight.recommendation}</p>
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : (
        <section className="space-y-3">
          {rows.length === 0 ? (
            <div className={AppLayoutClasses.cardMuted}>
              <p className="font-semibold text-zinc-900">{labels.empty}</p>
              <p className="mt-2 text-sm text-zinc-600">{labels.noRecords}</p>
            </div>
          ) : (
            rows.map((row) => (
              <ItemCard
                key={row.id}
                title={row.title}
                summary={row.summary}
                badge={row.badge ?? row.status}
              />
            ))
          )}
        </section>
      )}
    </div>
  );
}
