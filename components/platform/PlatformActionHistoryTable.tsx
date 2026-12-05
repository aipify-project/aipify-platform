"use client";

import { useMemo, useState } from "react";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import type { PlatformAction } from "@/lib/platform/action-engine";
import {
  classifyActionHistoryProvenance,
  filterOperationalActions,
} from "@/lib/platform/action-history-provenance";

type Labels = {
  searchPlaceholder: string;
  includeDemo: string;
  demoBadge: string;
  columns: {
    timestamp: string;
    event: string;
    customer: string;
    environment: string;
    source: string;
    risk: string;
    result: string;
    details: string;
  };
  openDetails: string;
  closeDetails: string;
  empty: string;
  demoNote: string;
};

type Props = {
  actions: PlatformAction[];
  locale: string;
  labels: Labels;
};

function formatTs(value: string, locale: string): string {
  const ts = Date.parse(value);
  if (!Number.isFinite(ts)) return "—";
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(ts));
}

function riskKind(risk: string): "information" | "needs_attention" | "not_allowed" | "waiting" {
  if (risk === "critical" || risk === "high") return "not_allowed";
  if (risk === "medium") return "needs_attention";
  return "information";
}

function resultKind(status: string): "completed" | "needs_attention" | "waiting" | "not_allowed" {
  if (status === "success" || status === "partial_success") return "completed";
  if (status === "failed" || status === "rolled_back") return "not_allowed";
  if (status === "pending_approval" || status === "verification_pending") return "waiting";
  return "needs_attention";
}

/**
 * Compact read-only action history — no execute / restore controls.
 */
export function PlatformActionHistoryTable({ actions, locale, labels }: Props) {
  const [query, setQuery] = useState("");
  const [includeDemo, setIncludeDemo] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const rows = useMemo(() => {
    const base = filterOperationalActions(actions, includeDemo);
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((a) => {
      const hay = [
        a.title,
        a.customer_name,
        a.environment_type,
        a.recommended_by,
        a.status,
        a.risk_level,
        a.action_key,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [actions, includeDemo, query]);

  return (
    <div className="space-y-3">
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
        <label className="inline-flex items-center gap-2 text-sm text-[color:var(--aipify-text-secondary)]">
          <input
            type="checkbox"
            checked={includeDemo}
            onChange={(e) => setIncludeDemo(e.target.checked)}
          />
          {labels.includeDemo}
        </label>
      </div>
      <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.demoNote}</p>

      {rows.length === 0 ? (
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.empty}</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[color:var(--aipify-border)] bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/60 text-xs uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
              <tr>
                <th className="px-3 py-2 font-semibold">{labels.columns.timestamp}</th>
                <th className="px-3 py-2 font-semibold">{labels.columns.event}</th>
                <th className="px-3 py-2 font-semibold">{labels.columns.customer}</th>
                <th className="px-3 py-2 font-semibold">{labels.columns.environment}</th>
                <th className="px-3 py-2 font-semibold">{labels.columns.source}</th>
                <th className="px-3 py-2 font-semibold">{labels.columns.risk}</th>
                <th className="px-3 py-2 font-semibold">{labels.columns.result}</th>
                <th className="px-3 py-2 font-semibold">{labels.columns.details}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((action) => {
                const provenance = classifyActionHistoryProvenance(action);
                const open = expandedId === action.id;
                return (
                  <tr key={action.id} className="border-b border-[color:var(--aipify-border)] align-top">
                    <td className="whitespace-nowrap px-3 py-2 tabular-nums text-[color:var(--aipify-text-secondary)]">
                      {formatTs(action.executed_at ?? action.created_at, locale)}
                    </td>
                    <td className="px-3 py-2 font-medium text-[color:var(--aipify-text)]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{action.title}</span>
                        {provenance === "demo_seed" ? (
                          <AipifyStatusBadge kind="information" label={labels.demoBadge} />
                        ) : null}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-[color:var(--aipify-text-secondary)]">
                      {action.customer_name ?? "—"}
                    </td>
                    <td className="px-3 py-2 text-[color:var(--aipify-text-secondary)]">
                      {action.environment_type}
                    </td>
                    <td className="px-3 py-2 text-[color:var(--aipify-text-secondary)]">
                      {action.recommended_by}
                    </td>
                    <td className="px-3 py-2">
                      <AipifyStatusBadge kind={riskKind(action.risk_level)} label={action.risk_level} />
                    </td>
                    <td className="px-3 py-2">
                      <AipifyStatusBadge kind={resultKind(action.status)} label={action.status} />
                    </td>
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        className="text-sm font-medium text-[#7C3AED] underline-offset-2 hover:underline"
                        onClick={() => setExpandedId(open ? null : action.id)}
                        aria-expanded={open}
                      >
                        {open ? labels.closeDetails : labels.openDetails}
                      </button>
                      {open ? (
                        <div className="mt-2 max-w-md space-y-1 rounded-lg border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/40 px-3 py-2 text-xs text-[color:var(--aipify-text-secondary)]">
                          <p>{action.reason_generated}</p>
                          {action.expected_outcome ? <p>{action.expected_outcome}</p> : null}
                          {action.expected_impact ? <p>{action.expected_impact}</p> : null}
                          <p className="font-mono text-[10px] text-[color:var(--aipify-text-muted)]">
                            {action.id}
                          </p>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
