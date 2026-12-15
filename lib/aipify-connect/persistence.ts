/**
 * Durable persistence gate for Connect foundation.
 * TypeScript contracts alone never claim durable dedupe or queue operation.
 */

import {
  CONNECT_DURABLE_PERSISTENCE_VERIFIED,
  CONNECT_ROBOTS_ACTIVATED,
} from "./types";

export type ConnectDurableClaim =
  | "event_dedupe_store"
  | "sync_checkpoint_store"
  | "connect_job_queue"
  | "robot_activation";

export type ConnectDurableGateResult =
  | { ok: true; claim: ConnectDurableClaim }
  | {
      ok: false;
      claim: ConnectDurableClaim;
      reason: "persistence_unverified" | "robots_not_activated" | "sql_not_applied";
    };

/**
 * Fail-closed: until SQL YES + apply evidence sets CONNECT_DURABLE_PERSISTENCE_VERIFIED,
 * callers must not pretend durable operations succeeded.
 */
export function gateConnectDurableClaim(
  claim: ConnectDurableClaim,
): ConnectDurableGateResult {
  if (claim === "robot_activation") {
    if (!CONNECT_ROBOTS_ACTIVATED) {
      return { ok: false, claim, reason: "robots_not_activated" };
    }
  }
  if (!CONNECT_DURABLE_PERSISTENCE_VERIFIED) {
    return { ok: false, claim, reason: "persistence_unverified" };
  }
  return { ok: true, claim };
}

export const CONNECT_SQL_CANDIDATE_PATH =
  "docs/platform/sql-candidates/aipify_connect_core_contracts_v1.sql" as const;

export const CONNECT_SQL_CANDIDATE_STATUS = "PREPARED_ONLY_NOT_APPLIED" as const;
