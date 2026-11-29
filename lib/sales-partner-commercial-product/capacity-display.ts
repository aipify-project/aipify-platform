/**
 * Seat capacity display — Core license max_active_sellers only.
 * Never hardcode starter=10 as a global UI constant.
 */

export type SeatCapacityDisplay =
  | { kind: "configured"; maxActiveSellers: number; activeSellerCount: number; remaining: number }
  | { kind: "not_configured" }
  | { kind: "invalid" };

export function buildSeatCapacityDisplay(input: {
  maxActiveSellers: number | null | undefined;
  activeSellerCount: number | null | undefined;
}): SeatCapacityDisplay {
  if (input.maxActiveSellers == null) {
    return { kind: "not_configured" };
  }
  if (
    typeof input.maxActiveSellers !== "number" ||
    !Number.isInteger(input.maxActiveSellers) ||
    input.maxActiveSellers < 0
  ) {
    return { kind: "invalid" };
  }
  const active =
    typeof input.activeSellerCount === "number" &&
    Number.isInteger(input.activeSellerCount) &&
    input.activeSellerCount >= 0
      ? input.activeSellerCount
      : 0;
  return {
    kind: "configured",
    maxActiveSellers: input.maxActiveSellers,
    activeSellerCount: active,
    remaining: Math.max(0, input.maxActiveSellers - active),
  };
}
