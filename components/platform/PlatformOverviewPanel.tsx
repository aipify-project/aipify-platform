"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import SinceLastLoginSummaryPanel, {
  type SinceLastLoginSummaryLabels,
} from "@/components/shared/since-last-login/SinceLastLoginSummaryPanel";
import PriorityBadge from "@/components/platform/PriorityBadge";
import RecommendedActionsPanel from "@/components/platform/RecommendedActionsPanel";
import AipifyBrainOverviewSection from "@/components/platform/AipifyBrainOverviewSection";
import IntelligenceRecommendationsSection from "@/components/platform/IntelligenceRecommendationsSection";
import PlatformLearningPanel from "@/components/platform/PlatformLearningPanel";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { PlatformLayoutClasses } from "@/lib/design";
import { getGreetingPeriodForTimezone, getBrowserTimezone } from "@/lib/core/greeting";
import {
  type PlatformAdminSession,
  type PlatformDashboardSnapshot,
} from "@/lib/platform/ai-dashboard";
import {
  buildExecutiveBriefingItems,
  buildRecommendedActions,
  buildSinceLoginEvents,
} from "@/lib/platform/executive-intelligence";
import { getSystemHealth } from "@/lib/platform/metrics-dashboard";
import type { PlatformMetrics } from "@/lib/platform/types";
import type { OperationsHealthProjection } from "@/lib/platform/operations-health-projection";
import { summarizeOperationsHealthStatus } from "@/lib/platform/operations-health-projection";
import type { OperationsOverviewPayload } from "@/lib/platform/operations-overview";
import {
  sanitizeOperationalOverviewSnapshot,
  shouldSuppressNoIncidentsClaim,
} from "@/lib/platform/operations-overview-sanitizer";
import { formatPlatformDateTimeShort } from "@/lib/platform-presentation-quality";

type PlatformOverviewPanelProps = {
  sinceLastLoginLabels: SinceLastLoginSummaryLabels;
  labels: {
    title: string;
    subtitle: string;
    note: string;
    loading: string;
    loadErrorTitle: string;
    loadErrorMessage: string;
    retry: string;
    pulseLabel: string;
    platformScore: string;
    operationalLinksTitle: string;
    linkPlatformHealth: string;
    linkAuditLogs: string;
    linkInstallations: string;
    linkSupport: string;
    briefing: {
      title: string;
      greetingMorning: string;
      greetingAfternoon: string;
      greetingEvening: string;
      sinceVisit: string;
      newCustomers: string;
      trialsEnding: string;
      supportResolved: string;
      escalated: string;
      failedAutomations: string;
      systemWarnings: string;
      newRecommendations: string;
      followUp: string;
      noIncidents: string;
      incidents: string;
    };
    priorityLabels: Record<string, string>;
    healthReasons?: Record<string, string>;
    serviceLabels?: Record<string, string>;
    serviceStatuses?: Record<string, string>;
    observedAtLabel?: string;
    healthUnknownLabel?: string;
    recommendedActions: {
      title: string;
      suggestedAction: string;
      empty: string;
      trialsExpiring: { title: string; reason: string; action: string };
      healthDropped: { title: string; reason: string; action: string };
      escalationWaiting: { title: string; reason: string; action: string };
      revenueOpportunity: { title: string; reason: string; action: string };
      failedAutomation: { title: string; reason: string; action: string };
    };
    brain: {
      title: string;
      viewBrain: string;
      loading: string;
      approvedPatterns: string;
      awaitingReview: string;
      healingSuccessRate: string;
      learningConfidence: string;
      automationCoverage: string;
      pulseLabel: string;
      confidenceHigh: string;
      confidenceMedium: string;
      confidenceLow: string;
    };
    intelligenceRecommendations: {
      title: string;
      subtitle: string;
      loading: string;
      empty: string;
      confidence: string;
      viewQueue: string;
    };
    learning: {
      title: string;
      subtitle: string;
      loading: string;
      pulseLabel: string;
      totals: {
        patterns: string;
        approvedPatterns: string;
        learningEvents: string;
        healingExecutions: string;
      };
      patterns: {
        title: string;
        empty: string;
        approved: string;
        detections?: string;
      };
      environments: {
        title: string;
        internal: string;
        pilot: string;
        customer: string;
        enterprise: string;
      };
      privacyNote: string;
    };
    sinceLogin: {
      title: string;
      markRead: string;
      markedRead: string;
      expand: string;
      openModule: string;
      newCustomers: string;
      supportResolved: string;
      escalated: string;
      installationsCompleted: string;
      automationsTriggered: string;
      aiRecommendations: string;
      systemIncidents: string;
      revenueEvents: string;
      recommendationHint: string;
      empty: string;
    };
  };
};

const READ_STORAGE_KEY = "aipify-platform-since-login-read";

const OPERATIONAL_LINKS = [
  { href: "/platform/operations/platform-health", labelKey: "linkPlatformHealth" as const },
  { href: "/platform/operations/audit-logs", labelKey: "linkAuditLogs" as const },
  { href: "/platform/installations", labelKey: "linkInstallations" as const },
  { href: "/platform/support", labelKey: "linkSupport" as const },
] as const;

export default function PlatformOverviewPanel({
  sinceLastLoginLabels,
  labels,
}: PlatformOverviewPanelProps) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [session, setSession] = useState<PlatformAdminSession | null>(null);
  const [snapshot, setSnapshot] = useState<PlatformDashboardSnapshot | null>(null);
  const [metrics, setMetrics] = useState<PlatformMetrics | null>(null);
  const [healthProjection, setHealthProjection] = useState<OperationsHealthProjection | null>(null);
  const [partialLoad, setPartialLoad] = useState(false);
  const [markedRead, setMarkedRead] = useState(false);
  const [expandedEvent, setExpandedEvent] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setLoadError(false);
      setPartialLoad(false);

      try {
        const res = await fetch("/api/platform/operations/overview", { cache: "no-store" });
        if (cancelled) return;

        if (res.status === 401 || res.status === 403) {
          setSession(null);
          setSnapshot(null);
          setMetrics(null);
          setHealthProjection(null);
          setLoadError(true);
          return;
        }

        let payload: OperationsOverviewPayload | null = null;
        try {
          payload = (await res.json()) as OperationsOverviewPayload;
        } catch {
          setLoadError(true);
          return;
        }

        setSession(payload.session ?? {
          admin_name: "",
          previous_login_at: null,
          last_login_at: new Date().toISOString(),
        });
        setSnapshot(payload.snapshot);
        setMetrics(payload.metrics);
        setHealthProjection(payload.health ?? null);

        // Authenticated 200 responses always render the Operations shell.
        // Unavailable / error Core signals use honest banners — not a full-page failure.
        setPartialLoad(
          payload.loadState === "partial" ||
            payload.loadState === "unavailable" ||
            payload.loadState === "error" ||
            !payload.snapshot,
        );
        setLoadError(false);
      } catch {
        if (!cancelled) {
          setSession(null);
          setSnapshot(null);
          setMetrics(null);
          setHealthProjection(null);
          setLoadError(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  useEffect(() => {
    if (!session?.last_login_at) return;
    const stored = localStorage.getItem(`${READ_STORAGE_KEY}-${session.last_login_at}`);
    setMarkedRead(stored === "1");
  }, [session?.last_login_at]);

  const greeting = useMemo(() => {
    const part = getGreetingPeriodForTimezone(getBrowserTimezone());
    if (part === "morning") return labels.briefing.greetingMorning;
    if (part === "afternoon") return labels.briefing.greetingAfternoon;
    return labels.briefing.greetingEvening;
  }, [labels.briefing]);

  const operationalSnapshot = useMemo(
    () => sanitizeOperationalOverviewSnapshot(snapshot),
    [snapshot],
  );

  const healthAvailable =
    healthProjection?.state === "ready" || healthProjection?.state === "partial";

  const briefingItems = useMemo(() => {
    if (!operationalSnapshot) return [];
    return buildExecutiveBriefingItems(operationalSnapshot, labels.briefing, {
      suppressNoIncidentsClaim: shouldSuppressNoIncidentsClaim(
        Boolean(healthAvailable),
        operationalSnapshot,
      ),
    });
  }, [healthAvailable, labels.briefing, operationalSnapshot]);

  const recommendedActions = useMemo(() => {
    if (!operationalSnapshot) return [];
    return buildRecommendedActions(
      operationalSnapshot,
      metrics,
      labels.recommendedActions,
    );
  }, [labels.recommendedActions, metrics, operationalSnapshot]);

  const sinceLoginEvents = useMemo(() => {
    if (!operationalSnapshot) return [];
    return buildSinceLoginEvents(operationalSnapshot, metrics, labels.sinceLogin);
  }, [labels.sinceLogin, metrics, operationalSnapshot]);

  function handleMarkRead() {
    if (!session?.last_login_at) return;
    localStorage.setItem(`${READ_STORAGE_KEY}-${session.last_login_at}`, "1");
    setMarkedRead(true);
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <AipifyLoader centered />
        <span className="sr-only">{labels.loading}</span>
      </div>
    );
  }

  if (loadError || !session) {
    return (
      <div
        role="alert"
        className={`${PlatformLayoutClasses.card} flex flex-col gap-4 border-rose-200 bg-rose-50 sm:flex-row sm:items-start sm:justify-between dark:border-rose-800/80 dark:bg-rose-950/40`}
      >
        <div className="min-w-0">
          <h1 className="text-base font-semibold text-rose-950 dark:text-rose-50">
            {labels.loadErrorTitle}
          </h1>
          <p className="mt-1 text-sm text-rose-800/90 dark:text-rose-200/90">
            {labels.loadErrorMessage}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setReloadToken((token) => token + 1)}
          className="inline-flex shrink-0 items-center justify-center rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-medium text-rose-900 shadow-sm hover:bg-rose-100 dark:border-rose-700 dark:bg-rose-950 dark:text-rose-50"
        >
          {labels.retry}
        </button>
      </div>
    );
  }

  const adminName = session.admin_name;
  const health = metrics ? getSystemHealth(metrics) : null;
  const sharedHealthSummary = healthProjection
    ? summarizeOperationsHealthStatus(healthProjection)
    : "unknown";
  const sharedHealthKind =
    sharedHealthSummary === "operational"
      ? "completed"
      : sharedHealthSummary === "incident"
        ? "not_allowed"
        : sharedHealthSummary === "degraded"
          ? "needs_attention"
          : "information";

  return (
    <div className={PlatformLayoutClasses.page}>
      <header className={PlatformLayoutClasses.pageHeader}>
        <h1 className={PlatformLayoutClasses.pageTitle}>{labels.title}</h1>
        <p className={PlatformLayoutClasses.pageSubtitle}>{labels.subtitle}</p>
      </header>

      {partialLoad ? (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-50"
        >
          {healthProjection?.reason
            ? `${labels.note} — ${
                labels.healthReasons?.[healthProjection.reason] ??
                labels.healthUnknownLabel ??
                labels.priorityLabels.informational
              }`
            : labels.note}
          <button
            type="button"
            onClick={() => setReloadToken((token) => token + 1)}
            className="ml-3 inline-flex font-semibold underline-offset-2 hover:underline"
          >
            {labels.retry}
          </button>
        </div>
      ) : null}

      <section className={PlatformLayoutClasses.cardMuted}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {labels.operationalLinksTitle}
          </h2>
          <AipifyStatusBadge
            kind={sharedHealthKind}
            label={
              sharedHealthSummary === "operational"
                ? labels.serviceStatuses?.operational ?? labels.priorityLabels.informational
                : sharedHealthSummary === "unknown"
                  ? labels.serviceStatuses?.unknown ??
                    labels.healthUnknownLabel ??
                    labels.priorityLabels.informational
                  : sharedHealthSummary === "incident"
                    ? labels.serviceStatuses?.incident ?? labels.priorityLabels.critical
                    : labels.serviceStatuses?.degraded ?? labels.priorityLabels.important
            }
          />
        </div>
        {healthProjection?.observedAt ? (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {(labels.observedAtLabel ?? "").replace(
              "{time}",
              formatPlatformDateTimeShort(healthProjection.observedAt, {
                locale:
                  typeof document !== "undefined"
                    ? document.documentElement.lang || "en"
                    : "en",
                emptyFallback: "",
                invalidFallback: "",
              }) || "",
            )}
          </p>
        ) : null}
        {healthProjection && healthProjection.services.length > 0 ? (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {healthProjection.services.slice(0, 6).map((service) => {
              const kind =
                service.status === "incident"
                  ? "not_allowed"
                  : service.stale ||
                      service.status === "degraded" ||
                      service.status === "maintenance"
                    ? "needs_attention"
                    : service.status === "unknown"
                      ? "information"
                      : "completed";
              const statusLabel = service.stale
                ? labels.priorityLabels.important
                : labels.serviceStatuses?.[service.status] ??
                  (service.status === "unknown"
                    ? labels.healthUnknownLabel ?? labels.priorityLabels.informational
                    : labels.priorityLabels.informational);
              return (
                <li
                  key={service.key}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <span className="font-medium text-slate-800 dark:text-slate-100">
                    {labels.serviceLabels?.[service.key] ?? service.label}
                  </span>
                  <AipifyStatusBadge kind={kind} label={statusLabel} />
                </li>
              );
            })}
          </ul>
        ) : null}
        <div className={`mt-3 ${PlatformLayoutClasses.navCardGrid}`}>
          {OPERATIONAL_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm transition hover:border-slate-300 hover:shadow-md dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {labels[link.labelKey]}
            </Link>
          ))}
        </div>
      </section>

      <SinceLastLoginSummaryPanel
        scope="platform_admin"
        labels={sinceLastLoginLabels}
        variant="compact"
        touchLogin={false}
      />

      {operationalSnapshot ? (
        <section className="rounded-3xl border border-violet-100 bg-gradient-to-br from-violet-50/70 via-white to-indigo-50/40 p-6 shadow-sm sm:p-8 dark:border-violet-900/40 dark:from-violet-950/30 dark:via-slate-950 dark:to-indigo-950/20">
          <h2 className="text-lg font-semibold text-violet-900 dark:text-violet-200">
            {labels.briefing.title}
          </h2>
          <p className="mt-4 text-base font-semibold text-gray-900 dark:text-slate-100">
            {greeting.replace("{name}", adminName)}
          </p>
          <p className="mt-2 text-sm font-medium text-gray-600 dark:text-slate-400">
            {labels.briefing.sinceVisit}
          </p>
          {briefingItems.length === 0 ? (
            <p className="mt-4 text-sm text-gray-500 dark:text-slate-400">
              {labels.sinceLogin.empty}
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {briefingItems.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-start gap-2.5 rounded-xl bg-white/60 px-3 py-2.5 dark:bg-slate-900/50"
                >
                  <PriorityBadge
                    priority={item.priority}
                    label={labels.priorityLabels[item.priority] ?? item.priority}
                  />
                  <span className="text-sm leading-relaxed text-gray-700 dark:text-slate-300">
                    {item.message}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {health && healthAvailable ? (
            <p className="mt-5 text-xs text-gray-500 dark:text-slate-400">
              {labels.platformScore
                .replace("{score}", String(health.score))
                .replace("{label}", health.label)}
            </p>
          ) : null}
        </section>
      ) : null}

      {operationalSnapshot ? (
        <RecommendedActionsPanel
          title={labels.recommendedActions.title}
          actions={recommendedActions}
          priorityLabels={labels.priorityLabels}
          suggestedActionLabel={labels.recommendedActions.suggestedAction}
          empty={labels.recommendedActions.empty}
        />
      ) : null}

      <AipifyBrainOverviewSection labels={labels.brain} />

      <IntelligenceRecommendationsSection labels={labels.intelligenceRecommendations} />

      <PlatformLearningPanel labels={labels.learning} />

      {operationalSnapshot ? (
        <section className={PlatformLayoutClasses.card}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-slate-100">
              {labels.sinceLogin.title}
            </h2>
            <button
              type="button"
              onClick={handleMarkRead}
              disabled={markedRead}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-600 transition hover:border-violet-200 hover:text-violet-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300"
            >
              {markedRead ? labels.sinceLogin.markedRead : labels.sinceLogin.markRead}
            </button>
          </div>
          {markedRead || sinceLoginEvents.length === 0 ? (
            <p className="mt-4 text-sm text-gray-500 dark:text-slate-400">{labels.sinceLogin.empty}</p>
          ) : (
            <>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {sinceLoginEvents.map((event) => (
                  <li key={event.id}>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedEvent((current) => (current === event.id ? null : event.id))
                      }
                      className="w-full rounded-xl bg-gray-50/80 px-4 py-3 text-left text-sm text-gray-700 ring-1 ring-gray-100 transition hover:ring-violet-200 dark:bg-slate-900/50 dark:text-slate-300 dark:ring-slate-800"
                    >
                      <span className="font-medium">{event.label}</span>
                      {expandedEvent === event.id && event.href ? (
                        <Link
                          href={event.href}
                          className="mt-2 block text-xs font-semibold text-violet-600 hover:text-violet-700"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {labels.sinceLogin.openModule} →
                        </Link>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-sm text-violet-700 dark:text-violet-300">
                {labels.sinceLogin.recommendationHint}
              </p>
            </>
          )}
        </section>
      ) : null}

      <p className="text-sm text-slate-500 dark:text-slate-400">{labels.note}</p>
    </div>
  );
}
