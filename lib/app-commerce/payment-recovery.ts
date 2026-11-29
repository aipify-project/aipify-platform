/**
 * Payment failure / recovery lifecycle — fail-closed contracts.
 * No silent entitlement extension beyond grace without owner YES.
 */

export type PaymentFailureState =
  | "past_due"
  | "unpaid"
  | "incomplete"
  | "incomplete_expired"
  | "canceled";

export type PaymentRecoveryDecision =
  | {
      action: "enter_grace";
      mayOperateProgram: true;
      mayActivateSellerSeat: false;
      graceDays: number;
    }
  | {
      action: "suspend_access";
      mayOperateProgram: false;
      mayActivateSellerSeat: false;
      reason: "grace_exhausted" | "canceled" | "incomplete_expired";
    }
  | {
      action: "restore_on_paid";
      mayOperateProgram: true;
      mayActivateSellerSeat: true;
      requiresPaidInvoice: true;
    }
  | {
      action: "blocked_open_yes";
      reason: string;
    };

/** Default grace for past_due before suspend (owner-approved V18 commercial baseline: 5 days). */
export const DEFAULT_PAST_DUE_GRACE_DAYS = 5;

export function decidePaymentRecovery(input: {
  stripeSubscriptionStatus: PaymentFailureState | "active" | "trialing" | string;
  daysPastDue?: number;
  graceDays?: number;
}): PaymentRecoveryDecision {
  const status = input.stripeSubscriptionStatus;
  if (status === "active" || status === "trialing") {
    return {
      action: "restore_on_paid",
      mayOperateProgram: true,
      mayActivateSellerSeat: true,
      requiresPaidInvoice: true,
    };
  }
  if (status === "canceled" || status === "incomplete_expired") {
    return {
      action: "suspend_access",
      mayOperateProgram: false,
      mayActivateSellerSeat: false,
      reason: status === "canceled" ? "canceled" : "incomplete_expired",
    };
  }
  if (status === "past_due" || status === "unpaid" || status === "incomplete") {
    const grace = input.graceDays ?? DEFAULT_PAST_DUE_GRACE_DAYS;
    const days = input.daysPastDue ?? 0;
    if (days <= grace) {
      return {
        action: "enter_grace",
        mayOperateProgram: true,
        mayActivateSellerSeat: false,
        graceDays: grace,
      };
    }
    return {
      action: "suspend_access",
      mayOperateProgram: false,
      mayActivateSellerSeat: false,
      reason: "grace_exhausted",
    };
  }
  return {
    action: "blocked_open_yes",
    reason: `unmapped_subscription_status:${status}`,
  };
}
