"use client";

/**
 * Own campaign statistics from GET /api/certified-sales-partner/campaign-stats.
 * Clicks are Core click events, not unique people. Failed reads stay unavailable.
 * Never invent zeros from a missing payload.
 */

import { useCallback, useEffect, useState } from "react";
import type { CampaignConversion, CampaignLinkStats, CampaignOverviewStats } from "@/lib/certified-sales-partner/campaign-stats";

export type CspCampaignStatsState =
  | { phase: "loading" }
  | { phase: "unavailable" }
  | { phase: "error" }
  | { phase: "ready"; stats: CampaignOverviewStats };

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parseConversion(value: unknown): CampaignConversion | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  return {
    numerator: num(row.numerator),
    denominator: num(row.denominator),
    rate: num(row.rate),
    calculable: row.calculable === true,
  };
}

function parseLink(value: unknown): CampaignLinkStats | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (typeof row.linkId !== "string" || !row.linkId) return null;
  return {
    linkId: row.linkId,
    code: typeof row.code === "string" ? row.code : null,
    channel: typeof row.channel === "string" ? row.channel : null,
    productKey:
      typeof row.productKey === "string" && row.productKey.trim()
        ? row.productKey.trim().toLowerCase().replace(/-/g, "_")
        : null,
    active: row.active !== false,
    clicks: num(row.clicks),
    registrations: num(row.registrations),
    paidSales: num(row.paidSales),
  };
}

export function parseCspCampaignStats(payload: unknown): CampaignOverviewStats | null {
  if (!payload || typeof payload !== "object") return null;
  const stats = (payload as { stats?: unknown }).stats;
  if (!stats || typeof stats !== "object") return null;
  const row = stats as Record<string, unknown>;
  const registrationConversion = parseConversion(row.registrationConversion);
  const paidConversion = parseConversion(row.paidConversion);
  if (!registrationConversion || !paidConversion) return null;
  if (!Array.isArray(row.links)) return null;
  const earned =
    row.earnedCommissionByCurrency && typeof row.earnedCommissionByCurrency === "object"
      ? Object.fromEntries(
          Object.entries(row.earnedCommissionByCurrency as Record<string, unknown>).flatMap(([currency, amount]) => {
            const n = num(amount);
            return n == null ? [] : [[currency, n]];
          }),
        )
      : row.earnedCommissionByCurrency === null
        ? null
        : null;
  return {
    clickDefinition: "csp_attribution_events.click",
    clicks: num(row.clicks),
    registrations: num(row.registrations),
    paidSales: num(row.paidSales),
    registeredSales: num(row.registeredSales),
    earnedCommissionByCurrency: earned,
    registrationConversion,
    paidConversion,
    links: row.links.flatMap((item) => {
      const parsed = parseLink(item);
      return parsed ? [parsed] : [];
    }),
  };
}

export function useCspCampaignStats(enabled: boolean) {
  const [state, setState] = useState<CspCampaignStatsState>({ phase: "loading" });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/certified-sales-partner/campaign-stats", { cache: "no-store" });
        const data: unknown = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (res.status === 503 || (data as { backend_ready?: boolean } | null)?.backend_ready === false) {
          setState({ phase: "unavailable" });
          return;
        }
        if ((data as { stats?: unknown } | null)?.stats == null && res.ok) {
          setState({ phase: "unavailable" });
          return;
        }
        const stats = res.ok ? parseCspCampaignStats(data) : null;
        setState(stats ? { phase: "ready", stats } : { phase: "error" });
      } catch {
        if (!cancelled) setState({ phase: "error" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { state, reload };
}
