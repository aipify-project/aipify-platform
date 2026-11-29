/**
 * Operational subscription change executor — fail-closed mutations.
 * Decisions come from subscription-lifecycle; Stripe/Core writes require gates.
 */

import {
  decideSalesPartnerSubscriptionChange,
  type SalesPartnerSubscriptionChangeRequest,
} from "./subscription-change-policy";
import {
  buildCapacityUpgradeNotice,
  SUBSCRIPTION_OPEN_YES_ITEMS,
  type CancelDecision,
  type DowngradeDecision,
  type SalesPartnerLicenseLevelKey,
  type UpgradeDecision,
} from "./subscription-lifecycle";

/** Compile-time gate — flip only with YES_SUBSCRIPTION_MUTATIONS. */
export const SUBSCRIPTION_MUTATIONS_ACTIVATED = false;

export type SubscriptionOpsResult =
  | {
      ok: true;
      decision: UpgradeDecision | DowngradeDecision | CancelDecision;
      mutated: false;
      notice: ReturnType<typeof buildCapacityUpgradeNotice> | null;
      message: string;
    }
  | {
      ok: false;
      mutated: false;
      reason: string;
      openYesItems?: typeof SUBSCRIPTION_OPEN_YES_ITEMS;
      message: string;
    };

/**
 * Authorize + decide a Sales Partner subscription change.
 * Never mutates Stripe/Core while SUBSCRIPTION_MUTATIONS_ACTIVATED is false.
 */
export function executeSalesPartnerSubscriptionOps(
  input: SalesPartnerSubscriptionChangeRequest & {
    mutationsActivated?: boolean;
  },
): SubscriptionOpsResult {
  const decided = decideSalesPartnerSubscriptionChange(input);
  if (!decided.ok) {
    return {
      ok: false,
      mutated: false,
      reason: decided.reason,
      openYesItems: decided.openYesItems,
      message: decided.reason,
    };
  }

  // Mutations stay off until owner YES flips the module constant.
  if (!SUBSCRIPTION_MUTATIONS_ACTIVATED || input.mutationsActivated !== true) {
    const notice =
      input.action === "upgrade" && input.to
        ? buildCapacityUpgradeNotice({
            from: input.from,
            to: input.to as SalesPartnerLicenseLevelKey,
          })
        : null;
    return {
      ok: true,
      decision: decided.decision,
      mutated: false,
      notice,
      message: "decision_ready_mutation_gated",
    };
  }

  return {
    ok: false,
    mutated: false,
    reason: "mutation_path_unreachable",
    message: "Subscription mutations are not activated.",
  };
}
