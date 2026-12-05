"use client";

import { formatAppMoney } from "@/lib/commercial-packages/format-app-money";
import type { PlatformFinanceSeriesPayload } from "@/lib/platform-portal/finance-metrics-contract";

type FinanceCashSeriesChartProps = {
  series: PlatformFinanceSeriesPayload | null;
  locale: string;
  unavailable: string;
  title: string;
  hint: string;
  periodLabel: string;
};

/** Simple per-currency monthly cash bars — no fabricated buckets. */
export function FinanceCashSeriesChart({
  series,
  locale,
  unavailable,
  title,
  hint,
  periodLabel,
}: FinanceCashSeriesChartProps) {
  if (!series || series.state !== "value") {
    return (
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        <p className="mt-2 text-sm text-slate-600">{series?.reason ? unavailable : unavailable}</p>
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      </div>
    );
  }

  const byCurrency = new Map<string, Array<{ bucketStart: string; value: number }>>();
  for (const row of series.rows) {
    const list = byCurrency.get(row.currency) ?? [];
    list.push({ bucketStart: row.bucketStart, value: row.value });
    byCurrency.set(row.currency, list);
  }

  if (byCurrency.size === 0) {
    return (
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        <p className="mt-2 text-sm tabular-nums text-slate-800">0</p>
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5">
      <div>
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        <p className="mt-1 text-xs text-slate-500">
          {periodLabel}: {series.from ?? "—"} → {series.to ?? "—"}
        </p>
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      </div>
      {Array.from(byCurrency.entries()).map(([currency, points]) => {
        const max = Math.max(...points.map((p) => p.value), 0);
        return (
          <div key={currency} className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{currency}</p>
            <ul className="space-y-2">
              {points.map((point) => {
                const width = max > 0 ? Math.max(4, Math.round((point.value / max) * 100)) : 0;
                const money = formatAppMoney(point.value, currency, locale) ?? String(point.value);
                return (
                  <li key={`${currency}-${point.bucketStart}`} className="space-y-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-slate-600">
                      <span>{point.bucketStart.slice(0, 10)}</span>
                      <span className="font-semibold tabular-nums text-slate-900" title={money}>
                        {money}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-violet-600"
                        style={{ width: `${width}%` }}
                        aria-hidden
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
