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
  verifiedZeroLabel?: string;
};

/**
 * Genuine SVG bar chart with axes for verified Finance cash series.
 * Empty rows with state=value → verified zero; unavailable → honest empty state.
 * Never fabricates buckets.
 */
export function FinanceCashSeriesChart({
  series,
  locale,
  unavailable,
  title,
  hint,
  periodLabel,
  verifiedZeroLabel = "0",
}: FinanceCashSeriesChartProps) {
  if (!series || series.state !== "value") {
    return (
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        <p className="mt-2 text-sm text-slate-600" role="status">
          {unavailable}
        </p>
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
        <svg viewBox="0 0 320 120" className="mt-4 h-28 w-full text-slate-200" aria-hidden>
          <line x1="32" y1="8" x2="32" y2="96" stroke="currentColor" strokeWidth="1" />
          <line x1="32" y1="96" x2="312" y2="96" stroke="currentColor" strokeWidth="1" />
        </svg>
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
        <p className="mt-2 text-sm tabular-nums text-slate-800" role="status">
          {verifiedZeroLabel}
        </p>
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
        <svg viewBox="0 0 320 120" className="mt-4 h-28 w-full text-slate-300" aria-hidden>
          <line x1="32" y1="8" x2="32" y2="96" stroke="currentColor" strokeWidth="1" />
          <line x1="32" y1="96" x2="312" y2="96" stroke="currentColor" strokeWidth="1" />
          <text x="36" y="92" className="fill-slate-400 text-[10px]">
            {periodLabel}
          </text>
        </svg>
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
        const chartH = 100;
        const chartW = Math.max(280, points.length * 36);
        const barW = Math.min(28, Math.floor((chartW - 40) / Math.max(points.length, 1)) - 4);
        return (
          <div key={currency} className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{currency}</p>
            <svg
              viewBox={`0 0 ${chartW} ${chartH + 28}`}
              className="h-36 w-full max-w-full"
              role="img"
              aria-label={`${title} ${currency}`}
            >
              <line x1="36" y1="8" x2="36" y2={chartH} stroke="#CBD5E1" strokeWidth="1" />
              <line
                x1="36"
                y1={chartH}
                x2={chartW - 8}
                y2={chartH}
                stroke="#CBD5E1"
                strokeWidth="1"
              />
              <text x="4" y="14" className="fill-slate-400 text-[9px]">
                {max > 0 ? formatAppMoney(max, currency, locale) ?? String(max) : "0"}
              </text>
              <text x="4" y={chartH} className="fill-slate-400 text-[9px]">
                0
              </text>
              {points.map((point, index) => {
                const h =
                  max > 0 ? Math.max(point.value > 0 ? 4 : 0, (point.value / max) * (chartH - 12)) : 0;
                const x = 44 + index * (barW + 8);
                const y = chartH - h;
                const money =
                  formatAppMoney(point.value, currency, locale) ?? String(point.value);
                return (
                  <g key={`${currency}-${point.bucketStart}`}>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={h}
                      rx={3}
                      className="fill-[#7C3AED]"
                    >
                      <title>{`${point.bucketStart.slice(0, 10)}: ${money}`}</title>
                    </rect>
                    <text
                      x={x + barW / 2}
                      y={chartH + 14}
                      textAnchor="middle"
                      className="fill-slate-500 text-[8px]"
                    >
                      {point.bucketStart.slice(5, 10)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        );
      })}
    </div>
  );
}
