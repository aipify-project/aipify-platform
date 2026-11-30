/**
 * Channel performance metrics — unavailable must never render as zero.
 */

import type { SharedMarketingChannelKey } from "./channel-formats";

export type ChannelMetricValue =
  | { kind: "measured"; value: number }
  | { kind: "unavailable" };

export type SharedMarketingChannelStatsRow = {
  channel: SharedMarketingChannelKey;
  clicks: ChannelMetricValue;
  registrations: ChannelMetricValue;
  qualifiedSales: ChannelMetricValue;
  revenue: ChannelMetricValue;
  commission: ChannelMetricValue;
};

export function metricOrUnavailable(raw: unknown): ChannelMetricValue {
  if (typeof raw === "number" && Number.isFinite(raw) && raw >= 0) {
    return { kind: "measured", value: raw };
  }
  return { kind: "unavailable" };
}

export function formatChannelMetric(
  metric: ChannelMetricValue,
  unavailableLabel: string,
): string {
  if (metric.kind === "unavailable") return unavailableLabel;
  return String(metric.value);
}

/** Empty verified zero is allowed only when Core marks measured=true. */
export function buildEmptyChannelStats(
  channels: readonly SharedMarketingChannelKey[],
  measured: boolean,
): SharedMarketingChannelStatsRow[] {
  return channels.map((channel) => {
    const cell: ChannelMetricValue = measured
      ? { kind: "measured", value: 0 }
      : { kind: "unavailable" };
    return {
      channel,
      clicks: cell,
      registrations: cell,
      qualifiedSales: cell,
      revenue: cell,
      commission: cell,
    };
  });
}
