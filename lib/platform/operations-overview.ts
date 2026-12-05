import type {
  PlatformAdminSession,
  PlatformDashboardSnapshot,
} from "@/lib/platform/ai-dashboard";
import type { PlatformMetrics } from "@/lib/platform/types";
import type { OperationsHealthProjection } from "@/lib/platform/operations-health-projection";

export type OperationsOverviewPayload = {
  session: PlatformAdminSession;
  snapshot: PlatformDashboardSnapshot | null;
  snapshotState: "ready" | "unavailable" | "unauthorized" | "error";
  snapshotReason: string | null;
  metrics: PlatformMetrics | null;
  metricsState: "ready" | "unavailable" | "error";
  health: OperationsHealthProjection;
  /** Partial when any source failed but others succeeded */
  loadState: "ready" | "partial" | "unavailable" | "unauthorized" | "error";
};
