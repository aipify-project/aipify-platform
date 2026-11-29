"use client";

import { AipifyLoadingState } from "@/components/ui/aipify-loading-state";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { parseSecurityDashboard, type SecurityDashboard } from "@/lib/aipify/security-compliance";
import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, RefreshCw, ShieldAlert } from "lucide-react";

type SecurityComplianceDashboardPanelProps = {
  labels: Record<string, string>;
};

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; dashboard: SecurityDashboard }
  | { kind: "empty" }
  | { kind: "denied" }
  | { kind: "error"; message?: string };

export function SecurityComplianceDashboardPanel({ labels }: SecurityComplianceDashboardPanelProps) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const res = await fetch("/api/aipify/security/dashboard");
      if (res.status === 401 || res.status === 403) {
        setState({ kind: "denied" });
        return;
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          access_state?: string;
          error?: string;
        };
        if (body.access_state === "permission_missing" || body.access_state === "access_denied") {
          setState({ kind: "denied" });
          return;
        }
        setState({ kind: "error", message: body.error });
        return;
      }
      const dashboard = parseSecurityDashboard(await res.json());
      if (!dashboard?.has_customer) {
        setState({ kind: "empty" });
        return;
      }
      setState({ kind: "ready", dashboard });
    } catch {
      setState({ kind: "error" });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.kind === "loading") {
    return <AipifyLoadingState message={labels.loading} centered />;
  }

  if (state.kind === "denied") {
    return (
      <EmptyCard
        icon={<ShieldAlert className="h-5 w-5 text-amber-700" aria-hidden />}
        title={labels.accessDeniedTitle ?? labels.emptyTitle ?? labels.loading}
        body={labels.accessDeniedBody ?? labels.emptyBody ?? labels.principle}
        actionLabel={labels.backToSettings}
        actionHref="/app/settings"
      />
    );
  }

  if (state.kind === "empty") {
    return (
      <EmptyCard
        icon={<ShieldAlert className="h-5 w-5 text-slate-600" aria-hidden />}
        title={labels.emptyTitle ?? labels.loading}
        body={labels.emptyBody ?? labels.principle}
        actionLabel={labels.openSecurityOverview ?? labels.backToSettings}
        actionHref="/app/settings/security"
      />
    );
  }

  if (state.kind === "error") {
    return (
      <div className={`${AppLayoutClasses.card} space-y-4`}>
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 text-rose-700" aria-hidden />
          <div>
            <h2 className="text-sm font-semibold text-aipify-text">
              {labels.loadErrorTitle ?? labels.emptyTitle ?? labels.loading}
            </h2>
            <p className="mt-1 text-sm text-aipify-text-secondary">
              {labels.loadErrorBody ?? labels.loadError ?? labels.principle}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-2 rounded-xl border border-aipify-border bg-white px-4 py-2 text-sm font-medium text-aipify-text hover:bg-aipify-canvas"
        >
          <RefreshCw className="h-4 w-4" aria-hidden />
          {labels.retry ?? labels.loading}
        </button>
      </div>
    );
  }

  const dashboard = state.dashboard;

  return (
    <div className="space-y-6">
      {dashboard.emergency_stop_active ? (
        <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900">
          {labels.emergencyStopActive}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: labels.openIncidents, value: dashboard.open_incidents ?? 0 },
          { label: labels.criticalIncidents, value: dashboard.critical_incidents ?? 0 },
          { label: labels.secretsExpiring, value: dashboard.secrets_expiring ?? 0 },
        ].map((c) => (
          <div key={c.label} className="rounded-xl border border-aipify-border bg-white p-4">
            <p className="text-xs text-aipify-text-secondary">{c.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-aipify-text">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href="/app/security/incidents" className="rounded-lg border border-aipify-border px-3 py-1.5 text-sm">
          {labels.incidents}
        </Link>
        <Link href="/app/security/secrets" className="rounded-lg border border-aipify-border px-3 py-1.5 text-sm">
          {labels.secrets}
        </Link>
        <Link href="/app/security/policies" className="rounded-lg border border-aipify-border px-3 py-1.5 text-sm">
          {labels.policies}
        </Link>
        <Link href="/app/compliance" className="rounded-lg border border-aipify-border px-3 py-1.5 text-sm">
          {labels.compliance}
        </Link>
        <Link
          href="/app/compliance/data-governance"
          className="rounded-lg border border-aipify-border px-3 py-1.5 text-sm"
        >
          {labels.dataGovernance}
        </Link>
      </div>

      <section className="rounded-xl border border-aipify-border bg-aipify-canvas/40 p-4">
        <h2 className="text-sm font-semibold text-aipify-text">{labels.recentDecisions}</h2>
        {dashboard.recent_policy_decisions.length === 0 ? (
          <p className="mt-2 text-sm text-aipify-text-secondary">{labels.noDecisions}</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {dashboard.recent_policy_decisions.map((d) => (
              <li key={d.id} className="rounded-lg border border-aipify-border bg-white px-3 py-2">
                <span className="font-medium">{d.action_key}</span> ·{" "}
                <span className="capitalize">{d.decision}</span>
                {d.reason ? <p className="text-xs text-aipify-text-secondary">{d.reason}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-xs text-aipify-text-secondary">{labels.principle}</p>
    </div>
  );
}

function EmptyCard({
  icon,
  title,
  body,
  actionLabel,
  actionHref,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  actionLabel?: string;
  actionHref?: string;
}) {
  return (
    <div className={`${AppLayoutClasses.card} space-y-4`}>
      <div className="flex items-start gap-3">
        {icon}
        <div>
          <h2 className="text-sm font-semibold text-aipify-text">{title}</h2>
          <p className="mt-1 text-sm text-aipify-text-secondary">{body}</p>
        </div>
      </div>
      {actionLabel && actionHref ? (
        <Link
          href={actionHref}
          className="inline-flex rounded-xl bg-[#7C3AED] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#6D28D9]"
        >
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
