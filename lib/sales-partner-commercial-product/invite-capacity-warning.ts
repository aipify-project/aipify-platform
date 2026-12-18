/**
 * Capacity warnings for seller invitations.
 * Invitations are not consumed seats. Warnings are informational.
 * Seat grant still happens only on authorized activation with Core capacity.
 */

export type InviteCapacityBand = "unknown" | "ok" | "info" | "near" | "full";

export type InviteCapacityWarning = {
  band: InviteCapacityBand;
  used: number | null;
  max: number | null;
  remaining: number | null;
  utilization: number | null;
  invitationsExceedRemaining: boolean;
};

export function resolveInviteCapacityWarning(input: {
  activeSellerCount: number | null | undefined;
  maxActiveSellers: number | null | undefined;
  recipientCount?: number;
}): InviteCapacityWarning {
  const used =
    typeof input.activeSellerCount === "number" &&
    Number.isInteger(input.activeSellerCount) &&
    input.activeSellerCount >= 0
      ? input.activeSellerCount
      : null;
  const max =
    typeof input.maxActiveSellers === "number" &&
    Number.isInteger(input.maxActiveSellers) &&
    input.maxActiveSellers >= 0
      ? input.maxActiveSellers
      : null;

  if (used == null || max == null) {
    return {
      band: "unknown",
      used,
      max,
      remaining: null,
      utilization: null,
      invitationsExceedRemaining: false,
    };
  }

  const remaining = Math.max(0, max - used);
  const utilization = max === 0 ? 1 : used / max;
  const recipientCount =
    typeof input.recipientCount === "number" && input.recipientCount > 0
      ? input.recipientCount
      : 0;
  const invitationsExceedRemaining = recipientCount > remaining;

  let band: InviteCapacityBand = "ok";
  if (remaining === 0 || used >= max) band = "full";
  else if (utilization >= 0.9) band = "near";
  else if (utilization >= 0.8) band = "info";

  return {
    band,
    used,
    max,
    remaining,
    utilization,
    invitationsExceedRemaining,
  };
}
