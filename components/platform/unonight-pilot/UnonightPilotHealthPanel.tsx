"use client";

import { useCallback, useEffect, useState } from "react";
import { AipifyLoadingState } from "@/components/ui/aipify-loading-state";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { AipifyProtectedActionDialog } from "@/components/shared/AipifyProtectedActionDialog";
import {
  buildPilotProtectedActionRequest,
  type PilotProtectedActionId,
  type PilotProtectedActionLabels,
} from "@/lib/platform/pilot-protected-actions";
import type { ProtectedActionConfirmationRequest } from "@/lib/platform/protected-action-confirmation";
import {
  parseUnonightPilotHealthDashboard,
  type UnonightPilotHealthDashboard,
} from "@/lib/unonight-pilot";

type UnonightPilotHealthPanelLabels = {
  title: string;
  subtitle: string;
  loading: string;
  healthState: string;
  killSwitch: string;
  killSwitchOn: string;
  killSwitchOff: string;
  readOnly: string;
  shadowMode: string;
  dataSources: string;
  syncRuns: string;
  discoveryReports: string;
  auditLogs: string;
  shadowPrepared: string;
  privacyNote: string;
  enableDiscovery: string;
  enableReadOnly: string;
  enableShadowMode: string;
  pause: string;
  disable: string;
  activateKillSwitch: string;
  deactivateKillSwitch: string;
  runDiscovery: string;
  runSync: string;
  approveSource: string;
  externalConnectionNote: string;
  stoppedControlsNote: string;
  toggleOn: string;
  toggleOff: string;
  emptySources: string;
  emptySyncRuns: string;
  emptyDiscovery: string;
  emptyAudit: string;
  actionSuccess: string;
  actionFailed: string;
  confirmDialog: {
    organization: string;
    environment: string;
    currentState: string;
    expectedState: string;
    consequences: string;
    requiredPermissions: string;
    working: string;
  };
  protectedActions: PilotProtectedActionLabels;
  healthStates: Record<string, string>;
};

type UnonightPilotHealthPanelProps = {
  labels: UnonightPilotHealthPanelLabels;
};

type PendingAction = {
  actionId: PilotProtectedActionId;
  payload?: Record<string, unknown>;
  request: ProtectedActionConfirmationRequest;
};

export function UnonightPilotHealthPanel({ labels }: UnonightPilotHealthPanelProps) {
  const [dashboard, setDashboard] = useState<UnonightPilotHealthDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/platform/unonight-pilot/center");
    if (res.ok) setDashboard(parseUnonightPilotHealthDashboard(await res.json()));
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function openConfirm(actionId: PilotProtectedActionId, payload?: Record<string, unknown>) {
    if (busy) return;
    setActionError(null);
    setActionNotice(null);
    setPending({
      actionId,
      payload,
      request: buildPilotProtectedActionRequest({
        actionId,
        organizationName: null,
        labels: labels.protectedActions,
      }),
    });
  }

  async function executePending() {
    if (!pending || busy) return;
    setBusy(true);
    setActionError(null);
    setActionNotice(null);

    try {
      let res: Response;
      if (pending.actionId === "run_discovery") {
        res = await fetch("/api/platform/unonight-pilot/discovery", { method: "POST" });
      } else if (pending.actionId === "run_sync") {
        res = await fetch("/api/platform/unonight-pilot/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        });
      } else {
        res = await fetch("/api/platform/unonight-pilot/state", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: pending.actionId,
            payload: pending.payload ?? {},
          }),
        });
      }

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setActionError(body?.error?.trim() || labels.actionFailed);
        setBusy(false);
        return;
      }

      setPending(null);
      setActionNotice(labels.actionSuccess);
      await load();
    } catch {
      setActionError(labels.actionFailed);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <AipifyLoadingState message={labels.loading} centered />;

  if (!dashboard?.found) {
    return (
      <div className="w-full p-6">
        <h1 className="text-2xl font-bold text-gray-900">{labels.title}</h1>
        <p className="mt-4 text-gray-600">{dashboard?.reason ?? labels.emptySources}</p>
      </div>
    );
  }

  const settings = dashboard.settings;
  const healthLabel =
    labels.healthStates[settings?.health_state ?? "disabled"] ?? settings?.health_state;
  const killSwitchOn = Boolean(settings?.kill_switch);
  const opsDisabled = busy || killSwitchOn;

  return (
    <div className="w-full space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">{labels.title}</h1>
        <p className="mt-2 text-gray-600">{labels.subtitle}</p>
        {dashboard.privacy_note ? (
          <p className="mt-3 rounded-xl border border-violet-100 bg-violet-50 px-4 py-3 text-sm text-violet-900">
            {labels.privacyNote}
          </p>
        ) : null}
        <p className="mt-2 text-sm text-amber-800">{labels.externalConnectionNote}</p>
        {killSwitchOn ? (
          <p className="mt-2 text-sm text-rose-800">{labels.stoppedControlsNote}</p>
        ) : null}
        {actionNotice ? (
          <p role="status" className="mt-2 text-sm text-emerald-800">
            {actionNotice}
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <p className="text-xs font-medium uppercase text-gray-500">{labels.healthState}</p>
          <div className="mt-2">
            <AipifyStatusBadge
              kind={
                settings?.health_state === "failed" || settings?.health_state === "paused"
                  ? "not_allowed"
                  : settings?.health_state === "degraded"
                    ? "needs_attention"
                    : "completed"
              }
              label={healthLabel ?? labels.toggleOff}
            />
          </div>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <p className="text-xs font-medium uppercase text-gray-500">{labels.killSwitch}</p>
          <div className="mt-2">
            <AipifyStatusBadge
              kind={killSwitchOn ? "not_allowed" : "completed"}
              label={killSwitchOn ? labels.killSwitchOn : labels.killSwitchOff}
            />
          </div>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <p className="text-xs font-medium uppercase text-gray-500">{labels.readOnly}</p>
          <div className="mt-2">
            <AipifyStatusBadge
              kind={settings?.read_only ? "completed" : "information"}
              label={settings?.read_only ? labels.toggleOn : labels.toggleOff}
            />
          </div>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <p className="text-xs font-medium uppercase text-gray-500">{labels.shadowMode}</p>
          <div className="mt-2">
            <AipifyStatusBadge
              kind={settings?.shadow_mode ? "needs_attention" : "information"}
              label={settings?.shadow_mode ? labels.toggleOn : labels.toggleOff}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          {
            actionId: "enable_discovery" as const,
            label: labels.enableDiscovery,
            blockedWhenStopped: true,
          },
          {
            actionId: "enable_read_only" as const,
            label: labels.enableReadOnly,
            blockedWhenStopped: true,
          },
          {
            actionId: "enable_shadow_mode" as const,
            label: labels.enableShadowMode,
            blockedWhenStopped: true,
          },
          { actionId: "pause" as const, label: labels.pause, blockedWhenStopped: true },
          { actionId: "disable" as const, label: labels.disable, blockedWhenStopped: true },
          {
            actionId: (killSwitchOn ? "kill_switch_off" : "kill_switch_on") as
              | "kill_switch_off"
              | "kill_switch_on",
            label: killSwitchOn ? labels.deactivateKillSwitch : labels.activateKillSwitch,
            blockedWhenStopped: false,
          },
        ].map((btn) => (
          <button
            key={btn.actionId}
            type="button"
            disabled={busy || (killSwitchOn && btn.blockedWhenStopped)}
            onClick={() => openConfirm(btn.actionId)}
            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50"
          >
            {btn.label}
          </button>
        ))}
        <button
          type="button"
          disabled={opsDisabled}
          onClick={() => openConfirm("run_discovery")}
          className="rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-50"
        >
          {labels.runDiscovery}
        </button>
        <button
          type="button"
          disabled={opsDisabled}
          onClick={() => openConfirm("run_sync")}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {labels.runSync}
        </button>
      </div>

      <section className="rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="text-lg font-semibold text-gray-900">{labels.dataSources}</h2>
        {(dashboard.data_sources ?? []).length === 0 ? (
          <p className="mt-3 text-sm text-gray-500">{labels.emptySources}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {(dashboard.data_sources ?? []).map((source) => (
              <li
                key={source.source_key}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-100 px-3 py-2 text-sm"
              >
                <div>
                  <p className="font-medium text-gray-900">{source.display_name}</p>
                  <p className="text-gray-500">
                    {source.source_key} · {source.sync_status}
                    {source.last_sync_at ? ` · ${source.last_sync_at}` : ""}
                  </p>
                </div>
                {!source.allowed ? (
                  <button
                    type="button"
                    disabled={opsDisabled}
                    onClick={() =>
                      openConfirm("approve_source", { source_key: source.source_key })
                    }
                    className="rounded border border-gray-200 px-2 py-1 text-xs hover:bg-gray-50 disabled:opacity-50"
                  >
                    {labels.approveSource}
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-gray-200 bg-white p-4">
          <h2 className="text-lg font-semibold text-gray-900">{labels.syncRuns}</h2>
          {(dashboard.recent_sync_runs ?? []).length === 0 ? (
            <p className="mt-3 text-sm text-gray-500">{labels.emptySyncRuns}</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm text-gray-700">
              {(dashboard.recent_sync_runs ?? []).slice(0, 5).map((run) => (
                <li key={run.id}>
                  {run.source_key} — {run.status} ({run.records_ingested})
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rounded-xl border border-gray-200 bg-white p-4">
          <h2 className="text-lg font-semibold text-gray-900">{labels.discoveryReports}</h2>
          {(dashboard.discovery_reports ?? []).length === 0 ? (
            <p className="mt-3 text-sm text-gray-500">{labels.emptyDiscovery}</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm text-gray-700">
              {(dashboard.discovery_reports ?? []).map((report) => (
                <li key={report.report_key}>
                  {report.report_key} — {report.status}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-sm text-gray-600">
            {labels.shadowPrepared}: {dashboard.shadow_recommendations_prepared ?? 0}
          </p>
        </section>
      </div>

      <section className="rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="text-lg font-semibold text-gray-900">{labels.auditLogs}</h2>
        {(dashboard.audit_logs ?? []).length === 0 ? (
          <p className="mt-3 text-sm text-gray-500">{labels.emptyAudit}</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm text-gray-700">
            {(dashboard.audit_logs ?? []).slice(0, 10).map((log, index) => (
              <li key={`${log.action}-${log.created_at}-${index}`}>
                {log.created_at} · {log.action} ({log.actor_type})
              </li>
            ))}
          </ul>
        )}
      </section>

      <AipifyProtectedActionDialog
        open={Boolean(pending)}
        request={pending?.request ?? null}
        busy={busy}
        errorMessage={actionError}
        onCancel={() => {
          if (busy) return;
          setPending(null);
          setActionError(null);
        }}
        onConfirm={() => void executePending()}
        labels={labels.confirmDialog}
      />
    </div>
  );
}
