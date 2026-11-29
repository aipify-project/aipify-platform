/**
 * Operational subscription change executor — fail-closed mutations.
 * Decisions come from subscription-lifecycle; Stripe/Core writes require gates.
 */

import {
  decideSalesPartnerSubscriptionChange,
  type SalesPartnerSubscriptionChangeRequest,
  type SalesPartnerSubscriptionChangeResult,
} from "./subscription-change-policy";
import { buildCapacityUpgradeNotice } from "./subscription-lifecycle";
import type { SalesPartnerLicenseLevelKey } from "./subscription-lifecycle";

export const SUBSCRIPTION_MUTATIONS_ACTIVATED = false as const;

export type SubscriptionOpsResult =
  | {
      ok: true;
      decision: Extract<SalesPartnerSubscriptionChangeResult, { ok: true }>["decision"];
      mutated: false;
      notice: ReturnType<typeof buildCapacityUpgradeNotice> | null;
      message: string;
    }
  | {
      ok: false;
      mutated: false;
      reason: string;
      openYesItems?: SalesPartnerSubscriptionChangeResult extends { openYesItems?: infer O }
        ? O
        : never;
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

  const mutationsOn =
    input.mutationsActivated === true && SUBSCRIPTION_MUTATIONS_ACTIVATED === true;
  if (!mutationsOn) {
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

  // Mutation path reserved for future YES — unreachable while flag is false.
  return {
    ok: false,
    mutated: false,
    reason: "mutation_path_unreachable",
    message: "Subscription mutations are not activated.",
  };
}
