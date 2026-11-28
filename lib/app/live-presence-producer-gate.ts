/**
 * APP customer portal presence producer mount — prepared, fail-closed.
 * Agent 4 owns Core SQL + heartbeat API. Agent 2 mounts only after coordinated YES.
 * Feature owner: CUSTOMER APP (mount) · Agent 4 (writer).
 */

export const APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE = false;

export const APP_LIVE_PRESENCE_PRODUCER_CONTRACT = {
  portal: "app_customer" as const,
  apiPath: "/api/live-presence/heartbeat",
  clientHelper: "lib/platform-portal/live-presence/client-heartbeat.ts",
  sqlCandidatePath:
    "docs/platform/sql-candidates/platform_admin_global_live_status_presence_snapshot_v1.sql",
  sqlSha256: "11d5e9b3159f3fc894ddf5ccffd27002229e697501b3bc427760c7a022e58a79",
  agent4OwnsCore: true,
  productionActivationRequiresSeparateYes: true,
} as const;

export type AppLivePresenceProducerMountStatus =
  | "gated_off"
  | "would_mount"
  | "blocked_missing_contract";

export function resolveAppLivePresenceProducerMountStatus(): AppLivePresenceProducerMountStatus {
  // Contract files exist on main (Agent 4). Mount stays gated off until owner YES.
  if (!APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE) {
    return "gated_off";
  }
  return "would_mount";
}
