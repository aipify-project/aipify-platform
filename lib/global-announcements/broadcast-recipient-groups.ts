/**
 * Platform broadcast recipient groups for Announcement Center V1.
 * Maps operator-facing groups onto existing Core `audience` values.
 * Dual fan-out ("both") stays unavailable until additive Core YES.
 */

import type { TargetAudience } from "./constants";

export const BROADCAST_RECIPIENT_GROUPS = ["sellers", "app_customers", "both"] as const;
export type BroadcastRecipientGroup = (typeof BROADCAST_RECIPIENT_GROUPS)[number];

export type BroadcastRecipientGroupResolution =
  | {
      group: "sellers" | "app_customers";
      available: true;
      audience: TargetAudience;
      emailDeliveryAllowed: false;
      notes: string;
    }
  | {
      group: "both";
      available: false;
      audience: null;
      emailDeliveryAllowed: false;
      notes: string;
    };

/**
 * Sellers → existing Core `growth_partners` (closest authoritative audience).
 * APP customers → `all_customers`.
 * Both → blocked until additive audience / dual-draft YES.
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
    available: false,
    audience: null,
    emailDeliveryAllowed: false,
    notes:
      "Dual fan-out to sellers and APP customers requires additive Core audience support and explicit YES — not available in this panel.",
  };
}

export function audienceForBroadcastGroup(
  group: BroadcastRecipientGroup,
): TargetAudience | null {
  const resolved = resolveBroadcastRecipientGroup(group);
  return resolved.available ? resolved.audience : null;
}
