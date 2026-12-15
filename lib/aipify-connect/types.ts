/**
 * Aipify Connect Core — shared foundation types (PKG-1).
 * Feature owner: PLATFORM (contracts) + APP (tenant connections).
 * Robots are capability labels on shared jobs — not seven services.
 * No activation, cron, or durable writes from this module alone.
 */

import type { CicProviderId } from "@/lib/commerce-integration-center/types";

export const CONNECT_CONTRACT_SCHEMA_VERSION = 1 as const;

/** Explicit activation gate — Production robots stay off until owner packages. */
export const CONNECT_ROBOTS_ACTIVATED = false as const;

/** Durable persistence is not claimed until SQL YES + apply evidence. */
export const CONNECT_DURABLE_PERSISTENCE_VERIFIED = false as const;

export type ConnectProviderId = CicProviderId;

export const CONNECT_ROBOT_CAPABILITIES = [
  "discovery",
  "knowledge",
  "synchronization",
  "integration",
  "tracking",
  "health",
  "billing",
] as const;

export type ConnectRobotCapability = (typeof CONNECT_ROBOT_CAPABILITIES)[number];

export const CONNECT_JOB_STATUSES = [
  "queued",
  "leased",
  "running",
  "succeeded",
  "failed_retryable",
  "failed_permanent",
  "cancelled",
  "dead_letter",
] as const;

export type ConnectJobStatus = (typeof CONNECT_JOB_STATUSES)[number];

export const CONNECT_TRIGGER_TYPES = [
  "webhook",
  "oauth_callback",
  "install_heartbeat",
  "scheduled_reconcile",
  "operator_sync",
  "entitlement_change_readonly",
  "manual_replay",
] as const;

export type ConnectTriggerType = (typeof CONNECT_TRIGGER_TYPES)[number];

export type ConnectTenantBinding = {
  /** Always derived from authorized connection — never from external payload. */
  tenantId: string;
  connectionId: string;
  installationId: string | null;
  programId: string | null;
  providerId: ConnectProviderId;
};
