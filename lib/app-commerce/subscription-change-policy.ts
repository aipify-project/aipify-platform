import type { CommerceSubscriptionChangePolicy } from "./types";
import {
  decideCancel,
  decideDowngrade,
  decideUpgrade,
  SUBSCRIPTION_OPEN_YES_ITEMS,
  type CancelDecision,
  type DowngradeDecision,
  type SalesPartnerLicenseLevelKey,
  type UpgradeDecision,
} from "./subscription-lifecycle";

/**
 * Self-serve subscription changes: level transitions are decided by lifecycle
 * contracts. Open YES items remain fail-closed. Generic commerce (non-SP)
 * stays read-only until product-specific rules ship.
 */
export function getCommerceSubscriptionChangePolicy(): CommerceSubscriptionChangePolicy {
  return {
    allowed: false,
    reason: "policy_not_finalized",
    mode: "read_only_fail_closed",
  };
}

export type SalesPartnerSubscriptionChangeRequest = {
  action: "upgrade" | "downgrade" | "cancel";
  from: SalesPartnerLicenseLevelKey;
  to?: SalesPartnerLicenseLevelKey;
  activeSellerCount?: number;
  ownerYesOverCapacity?: boolean;
};

export type SalesPartnerSubscriptionChangeResult =
  | { ok: true; decision: UpgradeDecision | DowngradeDecision | CancelDecision }
  | {
      ok: false;
      reason: string;
      openYesItems?: typeof SUBSCRIPTION_OPEN_YES_ITEMS;
    };

export function decideSalesPartnerSubscriptionChange(
  input: SalesPartnerSubscriptionChangeRequest,
): SalesPartnerSubscriptionChangeResult {
  if (input.action === "upgrade") {
    if (!input.to) return { ok: false, reason: "target_level_required" };
    const decision = decideUpgrade({ from: input.from, to: input.to });
    return decision.allowed
      ? { ok: true, decision }
      : { ok: false, reason: decision.reason };
  }
  if (input.action === "downgrade") {
    if (!input.to) return { ok: false, reason: "target_level_required" };
    const decision = decideDowngrade({
      from: input.from,
      to: input.to,
      activeSellerCount: input.activeSellerCount ?? 0,
      ownerYesOverCapacity: input.ownerYesOverCapacity,
    });
    if (!decision.allowed && decision.reason === "active_sellers_exceed_target_without_owner_yes") {
      return {
        ok: false,
        reason: decision.reason,
        openYesItems: SUBSCRIPTION_OPEN_YES_ITEMS,
      };
    }
    return decision.allowed
      ? { ok: true, decision }
      : { ok: false, reason: decision.reason };
  }
  if (input.action === "cancel") {
    const decision = decideCancel({ levelKey: input.from });
    return decision.allowed
      ? { ok: true, decision }
      : { ok: false, reason: decision.reason };
  }
  return { ok: false, reason: "unknown_action" };
}
