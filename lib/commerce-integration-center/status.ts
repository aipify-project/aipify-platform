/**
 * Map CIC connection status → Aipify status system kinds for badges.
 */

import type { AipifyStatusKind } from "@/lib/design/status-system";
import type { CicConnectionStatus } from "./types";

export function cicStatusToAipifyKind(
  status: CicConnectionStatus,
): AipifyStatusKind {
  switch (status) {
    case "connected":
    case "syncing":
      return "completed";
    case "testing":
    case "pending_approval":
    case "available":
    case "not_connected":
      return "waiting";
    case "needs_attention":
      return "needs_attention";
    case "disconnected":
    case "unavailable":
      return "not_allowed";
    default:
      return "waiting";
  }
}

/** Phase A cards: available providers show as Not connected (honest). */
export function cicPhaseADisplayStatus(
  status: CicConnectionStatus,
): CicConnectionStatus {
  if (status === "available") return "not_connected";
  return status;
}
