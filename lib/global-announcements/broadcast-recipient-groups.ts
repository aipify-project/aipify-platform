/**
 * Platform broadcast recipient groups for Announcement Center.
 * Maps operator-facing groups onto Core `audience` values.
 * Both → single audience `sellers_and_app_customers` (never two publishes).
 */

import type { TargetAudience } from "./constants";

export const BROADCAST_RECIPIENT_GROUPS = ["sellers", "app_customers", "both"] as const;
export type BroadcastRecipientGroup = (typeof BROADCAST_RECIPIENT_GROUPS)[number];

export type BroadcastRecipientGroupResolution =
  | {
      group: BroadcastRecipientGroup;
      available: true;
      audience: TargetAudience;
      emailDeliveryAllowed: false;
      notes: string;
    }
  | {
      group: BroadcastRecipientGroup;
      available: false;
      audience: null;
      emailDeliveryAllowed: false;
      notes: string;
    };

/**
 * Sellers → `growth_partners`.
 * APP customers → `all_customers`.
 * Both → `sellers_and_app_customers` (one Core write; dedupe at fan-out).
 */
export function resolveBroadcastRecipientGroup(
  group: BroadcastRecipientGroup,
): BroadcastRecipientGroupResolution {
  if (group === "sellers") {
    return {
      group,
      available: true,
      audience: "growth_partners",
      emailDeliveryAllowed: false,
      notes: "Maps to Core audience growth_partners. Portal delivery only; email stays off.",
    };
  }
  if (group === "app_customers") {
    return {
      group,
      available: true,
      audience: "all_customers",
      emailDeliveryAllowed: false,
      notes: "Maps to Core audience all_customers. Portal delivery only; email stays off.",
    };
  }
  return {
    group: "both",
    available: true,
    audience: "sellers_and_app_customers",
    emailDeliveryAllowed: false,
    notes:
      "Single Core audience sellers_and_app_customers. Fan-out must dedupe by recipient identity. Never two publishes. Email stays off.",
  };
}

export function audienceForBroadcastGroup(
  group: BroadcastRecipientGroup,
): TargetAudience | null {
  const resolved = resolveBroadcastRecipientGroup(group);
  return resolved.available ? resolved.audience : null;
}

/**
 * Dedupe recipient identities before preview/fan-out.
 * Prefer auth user id; fall back to normalized email; never store PII in logs.
 */
export function dedupeBroadcastRecipientIdentities(
  rows: Array<{ id?: string | null; email?: string | null }>,
): { uniqueCount: number; droppedDuplicates: number; keys: string[] } {
  const seen = new Set<string>();
  const keys: string[] = [];
  let dropped = 0;
  for (const row of rows) {
    const id = typeof row.id === "string" ? row.id.trim() : "";
    const email = typeof row.email === "string" ? row.email.trim().toLowerCase() : "";
    const key = id ? `id:${id}` : email ? `email:${email}` : "";
    if (!key) continue;
    if (seen.has(key)) {
      dropped += 1;
      continue;
    }
    seen.add(key);
    keys.push(key);
  }
  return { uniqueCount: keys.length, droppedDuplicates: dropped, keys };
}

/** Idempotent delivery key for announcement + recipient (no PII). */
export function announcementDeliveryIdempotencyKey(
  announcementId: string,
  recipientKey: string,
  channel: "portal" | "email" = "portal",
): string {
  return `gacc:${announcementId}:${channel}:${recipientKey}`;
}
