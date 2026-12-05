"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import PlatformActionCard, {
  type PlatformActionCardLabels,
} from "@/components/platform/PlatformActionCard";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import {
  parsePlatformActions,
  type PlatformAction,
} from "@/lib/platform/action-engine";
import {
  computeActionCenterOperationalMetrics,
  filterActionsForCenterView,
} from "@/lib/platform/action-history-provenance";
import { createClient } from "@/lib/supabase/client";

export type ActionCenterView = "pending" | "approved" | "followup";

type Labels = {
  title: string;
  subtitle: string;
  approvalNote: string;
  loading: string;
  empty: string;
  loadError: string;
  searchPlaceholder: string;
  viewPending: string;
  viewApproved: string;
  viewFollowUp: string;
  metricPending: string;
  metricApproved: string;
  metricFollowUp: string;
  metricExecuted: string;
  linkAudit: string;
  linkTemplates: string;
  linkPolicies: string;
  configNote: string;
  card: PlatformActionCardLabels;
};

type Props = {
  locale: string;
  labels: Labels;
  showActions?: boolean;
};

const VIEWS: ActionCenterView[] = ["pending", "approved", "followup"];

function parseView(raw: string | null): ActionCenterView {
  if (raw === "approved" || raw === "followup") return raw;
  return "pending";
}

export default function OperationsActionCenterPanel({
  locale,
  labels,
  showActions = false,
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const view = parseView(searchParams.get("view"));

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [actions, setActions] = useState<PlatformAction[]>([]);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(false);
    const supabase = createClient();
    const result = await supabase.rpc("list_platform_actions", { p_status: null });
    if (result.error) {
      setActions([]);
      setLoadError(true);
    } else {
      setActions(!result.data ? [] : parsePlatformActions(result.data));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const metrics = useMemo(
    () => computeActionCenterOperationalMetrics(actions),
    [actions],
  );

  const visible = useMemo(() => {
    const base = filterActionsForCenterView(actions, view);
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((a) => {
      const hay = [a.title, a.customer_name, a.action_key, a.environment_type, a.status]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [actions, view, query]);

  const selected = useMemo(
    () => visible.find((a) => a.id === selectedId) ?? null,
    [visible, selectedId],
  );

  function setView(next: ActionCenterView) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", next);
    router.replace(`/platform/operations/actions?${params.toString()}`);
    setSelectedId(null);
  }

  async function postAction(id: string, endpoint: string) {
    const response = await fetch(`/api/platform/actions/${id}/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    if (response.ok) await load();
  }

  if (loading) {
    return <p className="text-sm text-[color:var(--aipify-text-muted)]">{labels.loading}</p>;
  }

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold text-[color:var(--aipify-text)]">
          {labels.title}
        </h1>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.subtitle}</p>
        <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.approvalNote}</p>
      </header>

      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label={labels.metricPending} value={metrics.pending} />
        <Metric label={labels.metricApproved} value={metrics.approved} />
        <Metric label={labels.metricFollowUp} value={metrics.followUp} />
        <Metric label={labels.metricExecuted} value={metrics.executed} />
      </dl>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label={labels.title}>
        {VIEWS.map((id) => {
          const active = view === id;
          const label =
            id === "pending"
              ? labels.viewPending
              : id === "approved"
                ? labels.viewApproved
                : labels.viewFollowUp;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setView(id)}
              className={`min-h-9 rounded-xl border px-3 text-sm font-medium transition ${
                active
                  ? "border-[#16A34A] bg-white text-[color:var(--aipify-text)] ring-2 ring-[#16A34A]/35"
                  : "border-[color:var(--aipify-border)] bg-white text-[color:var(--aipify-text-secondary)] hover:border-slate-300"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative block w-full max-w-md">
          <span className="sr-only">{labels.searchPlaceholder}</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={labels.searchPlaceholder}
            className="min-h-9 w-full rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm"
          />
        </label>
        <div className="flex flex-wrap gap-3 text-sm">
          <Link
            href="/platform/operations/audit-logs"
            className="font-medium text-[#7C3AED] underline-offset-2 hover:underline"
          >
            {labels.linkAudit}
          </Link>
          <Link
            href="/platform/actions/templates"
            className="font-medium text-[color:var(--aipify-text-secondary)] underline-offset-2 hover:underline"
          >
            {labels.linkTemplates}
          </Link>
          <Link
            href="/platform/actions/policies"
            className="font-medium text-[color:var(--aipify-text-secondary)] underline-offset-2 hover:underline"
          >
            {labels.linkPolicies}
          </Link>
        </div>
      </div>
      <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.configNote}</p>

      {loadError ? (
        <p role="alert" className="text-sm text-rose-700">
          {labels.loadError}
        </p>
      ) : visible.length === 0 ? (
        <p className="text-sm text-[color:var(--aipify-text-muted)]">{labels.empty}</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
          <div className="overflow-hidden rounded-2xl border border-[color:var(--aipify-border)] bg-white">
            <table className="min-w-full divide-y divide-slate-100 text-sm">
              <tbody className="divide-y divide-slate-100">
                {visible.map((action) => (
                  <tr
                    key={action.id}
                    className={`cursor-pointer hover:bg-slate-50/80 ${
                      selectedId === action.id ? "bg-violet-50/60 ring-1 ring-inset ring-[#16A34A]/40" : ""
                    }`}
                    onClick={() => setSelectedId(action.id)}
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-[color:var(--aipify-text)]">{action.title}</p>
                      <p className="mt-0.5 text-xs text-[color:var(--aipify-text-muted)]">
                        {action.customer_name ?? "—"} · {action.environment_type}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <AipifyStatusBadge
                        kind={
                          action.status === "failed" || action.status === "rejected"
                            ? "not_allowed"
                            : action.status === "approved"
                              ? "completed"
                              : "waiting"
                        }
                        label={action.status}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="min-w-0">
            {selected ? (
              <PlatformActionCard
                action={selected}
                locale={locale}
                labels={labels.card}
                showActions={showActions}
                onApprove={showActions ? (id) => postAction(id, "approve") : undefined}
                onReject={showActions ? (id) => postAction(id, "reject") : undefined}
              />
            ) : (
              <p className="rounded-2xl border border-dashed border-[color:var(--aipify-border)] bg-white px-4 py-8 text-center text-sm text-[color:var(--aipify-text-muted)]">
                {labels.empty}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white p-4 shadow-sm">
      <dt className="text-xs font-semibold uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
        {label}
      </dt>
      <dd className="mt-2 text-2xl font-bold text-[color:var(--aipify-text)]">{value}</dd>
    </div>
  );
}
