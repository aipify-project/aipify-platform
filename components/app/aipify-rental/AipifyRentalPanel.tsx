"use client";

import { useMemo } from "react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import type { AipifyRentalLabels } from "@/lib/aipify-rental-engine/labels";
import type { AipifyRentalSection } from "@/lib/aipify-rental-engine/config";
import {
  buildFixtureRentalCenter,
  type AipifyRentalCenter,
  type RentalCenterRow,
} from "@/lib/aipify-rental-engine/fixture-center";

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

function pickRows(center: AipifyRentalCenter, section: AipifyRentalSection): RentalCenterRow[] {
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
  const center = useMemo(() => buildFixtureRentalCenter(), []);
  const rows = pickRows(center, activeSection);

  return (
    <div className={AppLayoutClasses.sectionGap}>
      <p className="text-sm text-zinc-600">{labels.principle}</p>
      <p className="text-sm text-zinc-500">{labels.privacyNote}</p>
      <p className="text-sm text-zinc-500">{labels.merchantPaymentNote}</p>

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
              {center.tierLabel} · {center.entitlementActive ? "active" : "inactive"} ·{" "}
              {center.runtimeMode}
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
