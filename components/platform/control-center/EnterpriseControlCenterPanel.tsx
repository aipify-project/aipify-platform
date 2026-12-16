"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Bot,
  Coins,
  GitBranch,
  HeartPulse,
  Languages,
  Lock,
  Mail,
  Plug,
  RefreshCw,
  Shield,
  Workflow,
} from "lucide-react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { PlatformLayoutClasses } from "@/lib/design";
import {
  healthClassToStatusIcon,
  type MasterEngineInventoryLabels,
  type MasterEngineInventoryViewModel,
} from "@/lib/platform/master-engine-inventory";
import type { EnterpriseControlCenterBundle } from "@/lib/platform/control-center";
import type { EnterpriseControlCenterLabels } from "@/lib/platform/control-center/labels";
import {
  CONTROL_CENTER_TABS,
  controlCenterHref,
  parseControlCenterTab,
  type ControlCenterTab,
} from "@/lib/platform/control-center/tabs";

type Props = {
  initialTab: string;
  locale: string;
  labels: EnterpriseControlCenterLabels;
  engineLabels: MasterEngineInventoryLabels;
  bundle: EnterpriseControlCenterBundle;
  telemetryGaps: readonly string[];
  gateLabels: Record<string, string>;
  linkLabels: Record<string, string>;
};

const TAB_ICONS: Record<ControlCenterTab, typeof Activity> = {
  engines: Activity,
  robots: Bot,
  workflows: Workflow,
  integrations: Plug,
  health: HeartPulse,
  costs: Coins,
  permissions: Shield,
  activity: GitBranch,
};

function isInventoryPayload(value: unknown): value is MasterEngineInventoryViewModel {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.contractVersion === "string" &&
    typeof v.generatedAt === "string" &&
    Array.isArray(v.engines) &&
    v.secretsExposed === false &&
    v.crossTenantDataExposed === false
  );
}

export function EnterpriseControlCenterPanel({
  initialTab,
  locale,
  labels,
  engineLabels,
  bundle,
  telemetryGaps,
  gateLabels,
  linkLabels,
}: Props) {
  const tab = parseControlCenterTab(initialTab);
  const [inventory, setInventory] = useState<MasterEngineInventoryViewModel | null>(
    bundle.inventory,
  );
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [engineQuery, setEngineQuery] = useState("");
  const [healthFilter, setHealthFilter] = useState<string>("all");
  const [selectedEngineId, setSelectedEngineId] = useState<string | null>(null);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const res = await fetch("/api/platform/master-registry/inventory", {
        method: "GET",
        cache: "no-store",
      });
      if (!res.ok) {
        setFailed(true);
        return;
      }
      const json: unknown = await res.json();
      if (!isInventoryPayload(json)) {
        setFailed(true);
        return;
      }
      setInventory(json);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === "engines") void loadInventory();
  }, [tab, loadInventory]);

  const generatedLabel = useMemo(() => {
    const iso = inventory?.generatedAt ?? bundle.generatedAtIso;
    return new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  }, [inventory?.generatedAt, bundle.generatedAtIso, locale]);

  const filteredEngines = useMemo(() => {
    const rows = inventory?.engines ?? [];
    const q = engineQuery.trim().toLowerCase();
    return rows.filter((engine) => {
      if (healthFilter !== "all" && engine.healthClass !== healthFilter) return false;
      if (!q) return true;
      return (
        engine.title.toLowerCase().includes(q) ||
        engine.id.toLowerCase().includes(q) ||
        engine.ownerLayer.toLowerCase().includes(q)
      );
    });
  }, [inventory?.engines, engineQuery, healthFilter]);

  const rh = bundle.robotHealth;

  return (
    <div className={`${PlatformLayoutClasses.page} max-w-[1560px]`}>
      <div className={PlatformLayoutClasses.pageHeader}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED] ring-1 ring-[#E4D9FD]">
              <Activity className="h-5 w-5" aria-hidden="true" strokeWidth={1.75} />
            </span>
            <div>
              <h1 className={PlatformLayoutClasses.pageTitle}>{labels.title}</h1>
              <p className={PlatformLayoutClasses.pageSubtitle}>{labels.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadInventory()}
            className="inline-flex h-10 items-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 hover:border-[#7C3AED]/40"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            {labels.refresh}
          </button>
        </div>
        <p className="mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-5 py-4 text-sm text-slate-800">
          {labels.kompisHint}
        </p>
        <p className="mt-2 text-xs text-slate-500">{labels.consolidationNote}</p>
        <p className="mt-1 text-xs text-slate-500">
          {labels.contractVersionLabel}: {bundle.contractVersion} · {labels.generatedAtLabel}:{" "}
          {generatedLabel}
        </p>
      </div>

      <nav
        aria-label={labels.title}
        className="mt-6 flex flex-wrap gap-2"
      >
        {CONTROL_CENTER_TABS.map((id) => {
          const Icon = TAB_ICONS[id];
          const active = id === tab;
          return (
            <Link
              key={id}
              href={controlCenterHref(id)}
              className={`inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium ${
                active ? PlatformLayoutClasses.tabActive : PlatformLayoutClasses.tabIdle
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {labels.tabs[id]}
            </Link>
          );
        })}
      </nav>

      {tab === "engines" ? (
        <section className={`${PlatformLayoutClasses.card} mt-6`}>
          <h2 className="text-lg font-semibold text-slate-900">{labels.tabs.engines}</h2>
          <p className="mt-2 text-sm text-slate-600">{labels.enginesHint}</p>
          {inventory ? (
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm text-slate-700">
                <span className="font-medium">{labels.engineSearchLabel}</span>
                <input
                  type="search"
                  value={engineQuery}
                  onChange={(e) => setEngineQuery(e.target.value)}
                  placeholder={labels.engineSearchPlaceholder}
                  className="h-11 rounded-lg border border-slate-200 bg-white px-3 text-slate-900 outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/20"
                />
              </label>
              <label className="flex w-full flex-col gap-1 text-sm text-slate-700 sm:w-56">
                <span className="font-medium">{labels.engineHealthFilterLabel}</span>
                <select
                  value={healthFilter}
                  onChange={(e) => setHealthFilter(e.target.value)}
                  className="h-11 rounded-lg border border-slate-200 bg-white px-3 text-slate-900 outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/20"
                >
                  <option value="all">{labels.engineHealthFilterAll}</option>
                  <option value="healthy">{engineLabels.health.healthy}</option>
                  <option value="degraded">{engineLabels.health.degraded}</option>
                  <option value="paused">{engineLabels.health.paused}</option>
                  <option value="inactive">{engineLabels.health.inactive}</option>
                  <option value="error">{engineLabels.health.error}</option>
                  <option value="unknown">{engineLabels.health.unknown}</option>
                </select>
              </label>
            </div>
          ) : null}
          {loading && !inventory ? (
            <div className="flex min-h-[240px] items-center justify-center">
              <AipifyLoader centered />
            </div>
          ) : failed && !inventory ? (
            <p className="mt-4 text-sm text-amber-800">{engineLabels.loadErrorMessage}</p>
          ) : inventory ? (
            filteredEngines.length === 0 ? (
              <p className="mt-6 text-sm text-slate-600">{labels.engineFilterEmpty}</p>
            ) : (
              <div className="mt-6 overflow-x-auto">
                <table className="min-w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600">
                      <th className="py-2 pr-4 font-medium">{engineLabels.columns.engine}</th>
                      <th className="py-2 pr-4 font-medium">{engineLabels.columns.readiness}</th>
                      <th className="py-2 pr-4 font-medium">{engineLabels.columns.evidence}</th>
                      <th className="py-2 pr-4 font-medium">{engineLabels.columns.health}</th>
                      <th className="py-2 font-medium">{engineLabels.columns.cost}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEngines.map((engine) => (
                      <tr
                        key={engine.id}
                        className={`border-b border-slate-100 align-top cursor-pointer ${
                          selectedEngineId === engine.id ? "bg-[#F0EAFE]/40" : ""
                        }`}
                        onClick={() => setSelectedEngineId(engine.id)}
                      >
                        <td className="py-3 pr-4">
                          <div className="font-medium text-slate-900">{engine.title}</div>
                          <div className="text-xs text-slate-500">{engine.id}</div>
                        </td>
                        <td className="py-3 pr-4 text-slate-700">
                          {engineLabels.readiness[engine.catalogReadiness]}
                        </td>
                        <td className="py-3 pr-4 text-slate-700">
                          {engineLabels.evidence[engine.runtimeEvidence]}
                        </td>
                        <td className="py-3 pr-4">
                          <AipifyStatusBadge
                            status={healthClassToStatusIcon(engine.healthClass)}
                            label={engineLabels.health[engine.healthClass]}
                          />
                        </td>
                        <td className="py-3 text-slate-700">{engineLabels.cost[engine.costClass]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-3 text-xs text-slate-500">
                  {labels.engineFilterCount
                    .replace("{shown}", String(filteredEngines.length))
                    .replace("{total}", String(inventory.engines.length))}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {labels.evidenceFreshnessLabel}: {generatedLabel}
                </p>
                {selectedEngineId
                  ? (() => {
                      const engine = filteredEngines.find((e) => e.id === selectedEngineId);
                      if (!engine) return null;
                      return (
                        <div className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
                          <div className="font-medium text-slate-900">{engine.title}</div>
                          <p className="mt-1 text-slate-700">
                            {engineLabels.evidence[engine.runtimeEvidence]} ·{" "}
                            {engineLabels.health[engine.healthClass]}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {engine.runtimeEvidence === "unverified" ||
                            engine.runtimeEvidence === "unknown" ||
                            engine.healthClass === "unknown"
                              ? labels.unverified
                              : labels.evidenceFreshnessLabel}
                            : {generatedLabel}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <Link
                              href="/platform/control-center?tab=health"
                              className="text-xs font-medium text-[#7C3AED]"
                            >
                              {labels.healthTitle}
                            </Link>
                            <Link
                              href="/platform/communications"
                              className="text-xs font-medium text-[#7C3AED]"
                            >
                              {labels.linksTitle}
                            </Link>
                          </div>
                        </div>
                      );
                    })()
                  : null}
              </div>
            )
          ) : null}
        </section>
      ) : null}

      {tab === "robots" ? (
        <section className={`${PlatformLayoutClasses.card} mt-6`}>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <Bot className="h-5 w-5 text-[#7C3AED]" aria-hidden="true" />
            {labels.robotsTitle}
          </h2>
          <p className="mt-2 text-sm text-slate-600">{labels.robotsHint}</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            <li className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
              <div className="font-medium text-slate-800">{labels.robotsStatus}</div>
              <div className="mt-1 text-slate-700">
                {rh.healthClass === "inactive" ? labels.robotsInactive : labels.robotsUnknown}
              </div>
            </li>
            <li className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
              <div className="font-medium text-slate-800">{labels.lastRun}</div>
              <div className="mt-1 text-slate-700">{labels.unverified}</div>
            </li>
            <li className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
              <div className="font-medium text-slate-800">{labels.jobCounts}</div>
              <div className="mt-1 text-slate-700">{labels.unverified}</div>
            </li>
            <li className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
              <div className="font-medium text-slate-800">{labels.deadLetter}</div>
              <div className="mt-1 text-slate-700">{labels.deadLetterContract}</div>
            </li>
          </ul>
          <p className="mt-4 text-sm text-slate-600">{labels.routingNote}</p>
          <p className="mt-2 text-sm text-slate-600">{labels.durableUnverified}</p>
        </section>
      ) : null}

      {tab === "workflows" ? (
        <section className={`${PlatformLayoutClasses.card} mt-6`}>
          <h2 className="text-lg font-semibold text-slate-900">{labels.workflowsTitle}</h2>
          <p className="mt-2 text-sm text-slate-600">{labels.workflowsHint}</p>
          <div className="mt-6 overflow-x-auto">
            <table className="min-w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th className="py-2 pr-4 font-medium">{labels.flowColumn}</th>
                  <th className="py-2 pr-4 font-medium">{labels.intentColumn}</th>
                  <th className="py-2 pr-4 font-medium">{labels.sourceColumn}</th>
                  <th className="py-2 font-medium">{labels.sendGateColumn}</th>
                </tr>
              </thead>
              <tbody>
                {bundle.workflows.lifecycleIntents.map((intent) => (
                  <tr key={intent.flowId} className="border-b border-slate-100">
                    <td className="py-3 pr-4 font-medium text-slate-900">{intent.flowId}</td>
                    <td className="py-3 pr-4 text-slate-700">{intent.intentKey}</td>
                    <td className="py-3 pr-4 text-slate-700">{intent.source}</td>
                    <td className="py-3 text-slate-700">{labels.sendDisarmed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3 className="mt-8 text-sm font-semibold text-slate-900">{labels.automationTitle}</h3>
          <p className="mt-1 text-sm text-slate-600">{labels.automationHint}</p>
          <p className="mt-3 text-sm text-slate-700">
            {labels.automationHandlerCount.replace(
              "{count}",
              String(bundle.automation.handlerCount),
            )}
          </p>
          <div className="mt-3">
            <AipifyStatusBadge kind="restricted" label={labels.automationDisarmed} />
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th className="py-2 pr-4 font-medium">{labels.sourceColumn}</th>
                  <th className="py-2 pr-4 font-medium">{labels.intentColumn}</th>
                  <th className="py-2 font-medium">{labels.sendGateColumn}</th>
                </tr>
              </thead>
              <tbody>
                {bundle.automation.handlers.slice(0, 24).map((handler) => (
                  <tr key={`${handler.producer}:${handler.eventKind}`} className="border-b border-slate-100">
                    <td className="py-3 pr-4 text-slate-700">{handler.producer}</td>
                    <td className="py-3 pr-4 font-medium text-slate-900">{handler.eventKind}</td>
                    <td className="py-3 text-slate-700">{labels.sendDisarmed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {tab === "integrations" ? (
        <section className={`${PlatformLayoutClasses.card} mt-6`}>
          <h2 className="text-lg font-semibold text-slate-900">{labels.integrationsTitle}</h2>
          <p className="mt-2 text-sm text-slate-600">{labels.integrationsHint}</p>
          <ul className="mt-4 space-y-2 text-sm text-slate-700">
            {bundle.orchestration.routing.activationBlockedReasons.map((reason) => (
              <li key={reason} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
                {reason}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {tab === "health" ? (
        <section className={`${PlatformLayoutClasses.card} mt-6`}>
          <h2 className="text-lg font-semibold text-slate-900">{labels.healthTitle}</h2>
          <p className="mt-2 text-sm text-slate-600">{labels.healthHint}</p>
          <h3 className="mt-6 text-sm font-semibold text-slate-900">{labels.gatesTitle}</h3>
          <p className="mt-1 text-sm text-slate-600">{labels.gatesHint}</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {bundle.communicationGates.map((gate) => (
              <li
                key={gate.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
              >
                <span className="font-medium text-slate-800">
                  {gateLabels[gate.id] ?? gate.id}
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-700">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  {gate.armed ? labels.gateArmed : labels.gateDisarmed}
                </span>
              </li>
            ))}
          </ul>
          <h3 className="mt-6 text-sm font-semibold text-slate-900">{labels.telemetryGapsTitle}</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-700">
            {telemetryGaps.map((gap) => (
              <li key={gap} className="rounded-lg border border-slate-200 px-3 py-2">
                {gap}
              </li>
            ))}
          </ul>
          <h3 className="mt-6 text-sm font-semibold text-slate-900">{labels.serviceObservationsTitle}</h3>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {bundle.telemetry.services.map((svc) => (
              <li
                key={svc.id}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
              >
                <div className="font-medium capitalize text-slate-900">{svc.id}</div>
                <div className="mt-1 text-slate-700">{svc.observation}</div>
                <div className="mt-1 text-xs text-slate-500">{svc.note}</div>
              </li>
            ))}
          </ul>
          <h3 className="mt-6 text-sm font-semibold text-slate-900">{labels.remediationTitle}</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-700">
            {bundle.remediation.slice(0, 8).map((action) => (
              <li
                key={action.id}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3"
              >
                <div className="font-medium text-slate-900">{action.title}</div>
                <div className="mt-1 text-xs text-slate-500">
                  {action.available
                    ? action.effort
                    : action.reasonIfBlocked ?? labels.privilegedUnavailable}
                </div>
                <Link
                  href={action.href}
                  className="mt-2 inline-block text-xs font-medium text-[#7C3AED]"
                >
                  {labels.linksTitle}
                </Link>
              </li>
            ))}
          </ul>
          <h3 className="mt-6 text-sm font-semibold text-slate-900">{labels.externalAssistantsTitle}</h3>
          <ul className="mt-3 space-y-2 text-sm">
            {bundle.externalAssistants.connections.map((row) => (
              <li
                key={row.id}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3"
              >
                <div className="font-medium text-slate-900">{row.id}</div>
                <div className="mt-1 text-slate-700">
                  {row.oauthStatus} · {row.owner}
                </div>
                <div className="mt-1 text-xs text-slate-500">{row.note}</div>
              </li>
            ))}
          </ul>
          <h3 className="mt-6 text-sm font-semibold text-slate-900">{labels.kompisFeedbackTitle}</h3>
          <p className="mt-2 text-sm text-slate-700">
            {labels.kompisFeedbackObservation.replace(
              "{observation}",
              bundle.kompisFeedback.observation,
            )}
          </p>
          <ul className="mt-2 space-y-1 text-xs text-slate-600">
            {bundle.kompisFeedback.aggregate.remediation.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {tab === "costs" ? (
        <section className={`${PlatformLayoutClasses.card} mt-6`}>
          <h2 className="text-lg font-semibold text-slate-900">{labels.costsTitle}</h2>
          <p className="mt-2 text-sm text-slate-600">{labels.costsHint}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
              <div className="font-medium text-slate-800">{labels.budgetLabel}</div>
              <div className="mt-1 text-slate-700">{labels.unverified}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
              <div className="font-medium text-slate-800">{labels.actualSpendLabel}</div>
              <div className="mt-1 text-slate-700">{labels.unverified}</div>
            </div>
          </div>
          <p className="mt-4 text-xs text-slate-500">
            {labels.costSourceLabel}: {bundle.telemetry.costs.source}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {labels.automationHandlerCount.replace(
              "{count}",
              String(bundle.telemetry.automationHandlerCount),
            )}
          </p>
        </section>
      ) : null}

      {tab === "permissions" ? (
        <section className={`${PlatformLayoutClasses.card} mt-6`}>
          <h2 className="text-lg font-semibold text-slate-900">{labels.permissionsTitle}</h2>
          <p className="mt-2 text-sm text-slate-600">{labels.permissionsHint}</p>
          <ul className="mt-4 space-y-2 text-sm text-slate-700">
            {bundle.privilegedControls.map((control) => (
              <li
                key={control.action}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3"
              >
                <span className="font-medium capitalize text-slate-800">{control.action}</span>
                <span className="text-slate-600">{labels.privilegedUnavailable}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {tab === "activity" ? (
        <section className={`${PlatformLayoutClasses.card} mt-6`}>
          <h2 className="text-lg font-semibold text-slate-900">{labels.activityTitle}</h2>
          <p className="mt-2 text-sm text-slate-600">{labels.activityHint}</p>
          <p className="mt-4 text-sm text-slate-800">
            {labels.catalogSize}: {bundle.activity.operationalEventCatalogSize}
          </p>
          <p className="mt-2 text-sm text-slate-600">{labels.liveCountsUnverified}</p>
          <p className="mt-3 text-sm text-slate-800">
            {labels.automationTitle}: wired {bundle.eventWiring.summary.wired} · prepared{" "}
            {bundle.eventWiring.summary.prepared} · peer {bundle.eventWiring.summary.peerOwned}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {bundle.eventWiring.outboundArmed
              ? labels.gateArmed
              : labels.automationDisarmed}
          </p>
          <ul className="mt-4 max-h-64 space-y-2 overflow-y-auto">
            {bundle.eventWiring.rows.slice(0, 24).map((row) => (
              <li
                key={`${row.owner}-${row.eventKey}-${row.class}`}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
              >
                <div className="font-medium text-slate-900">
                  {row.eventKey} · {row.class} · {row.owner}
                </div>
                <div className="mt-1 text-slate-500">{row.note}</div>
                <Link href={row.remediationHref} className="mt-1 inline-block text-[#7C3AED]">
                  {labels.linksTitle}
                </Link>
              </li>
            ))}
          </ul>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {bundle.activity.operationalEventKeys.map((key) => (
              <li
                key={key}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
              >
                {key}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className={`${PlatformLayoutClasses.card} mt-6`}>
        <h2 className="text-lg font-semibold text-slate-900">{labels.linksTitle}</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          {bundle.quickLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:border-[#7C3AED]/40"
            >
              {link.href.includes("language") ? (
                <Languages className="h-4 w-4 text-[#7C3AED]" aria-hidden="true" />
              ) : (
                <Mail className="h-4 w-4 text-[#7C3AED]" aria-hidden="true" />
              )}
              {linkLabels[link.href] ?? link.href}
            </Link>
          ))}
        </div>
        <h3 className="mt-6 text-sm font-semibold text-slate-900">{labels.opsLinksTitle}</h3>
        <div className="mt-3 flex flex-wrap gap-3">
          {bundle.opsHubLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:border-[#7C3AED]/40"
            >
              {linkLabels[link.href] ?? link.href}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
