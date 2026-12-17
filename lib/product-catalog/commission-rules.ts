/**
 * Period-aware commission qualification rules.
 * Fixed and percent share the same Aipify program qualification timeline.
 * Percent settlement uses net_ex_vat_after_discount (owner-activated 2026-12-17).
 */

import {
  isPercentCommissionActivatable,
  PERCENT_COMMISSION_ACTIVE_BASIS,
  PERCENT_COMMISSION_STATUS,
} from "./percent-commission-contract";

export type CommissionBillingInterval = "month" | "year" | "one_time";

export type CommissionQualificationEvent =
  | "first_confirmed_payment"
  | "second_confirmed_paid_period"
  | "refund"
  | "chargeback"
  | "cancellation"
  | "renewal";

export type CommissionQualificationDecision =
  | {
      action: "accrue";
      model: "fixed_one_time" | "percent_of_net";
      reason:
        | "monthly_after_second_paid_period"
        | "annual_on_first_paid_year"
        | "one_time_on_first_paid";
    }
  | {
      action: "register_pending";
      model: "fixed_one_time" | "percent_of_net";
      reason: "monthly_first_payment_awaits_second_period";
    }
  | {
      action: "no_commission";
      reason:
        | "trial_or_unpaid"
        | "renewal_excluded"
        | "percent_core_blocked"
        | "unknown_interval"
        | "missing_capture";
    }
  | {
      action: "reclassify";
      reason: "refund_chargeback_or_cancel_keep_history";
    };

type QualifyInput = {
  interval: CommissionBillingInterval | null | undefined;
  event: CommissionQualificationEvent;
  paymentCaptured: boolean;
};

function qualifyByInterval(
  input: QualifyInput,
  model: "fixed_one_time" | "percent_of_net",
): CommissionQualificationDecision {
  if (!input.paymentCaptured && input.event === "first_confirmed_payment") {
    return { action: "no_commission", reason: "trial_or_unpaid" };
  }
  if (input.event === "renewal") {
    return { action: "no_commission", reason: "renewal_excluded" };
  }
  if (input.event === "refund" || input.event === "chargeback" || input.event === "cancellation") {
    return { action: "reclassify", reason: "refund_chargeback_or_cancel_keep_history" };
  }
  if (!input.interval) {
    return { action: "no_commission", reason: "unknown_interval" };
  }
  if (input.interval === "month") {
    if (input.event === "first_confirmed_payment") {
      return {
        action: "register_pending",
        model,
        reason: "monthly_first_payment_awaits_second_period",
      };
    }
    if (input.event === "second_confirmed_paid_period") {
      return {
        action: "accrue",
        model,
        reason: "monthly_after_second_paid_period",
      };
    }
  }
  if (input.interval === "year" && input.event === "first_confirmed_payment") {
    return {
      action: "accrue",
      model,
      reason: "annual_on_first_paid_year",
    };
  }
  if (input.interval === "one_time" && input.event === "first_confirmed_payment") {
    return {
      action: "accrue",
      model,
      reason: "one_time_on_first_paid",
    };
  }
  return { action: "no_commission", reason: "missing_capture" };
}

/** Fixed commission lifecycle — independent of later renewals. */
export function qualifyFixedCommission(input: QualifyInput): CommissionQualificationDecision {
  return qualifyByInterval(input, "fixed_one_time");
}

/**
 * Percent commission — same qualification timeline as fixed when activated.
 * Amount is computed from net ex VAT after discount at the qualifying payment.
 */
export function qualifyPercentCommission(input?: QualifyInput): CommissionQualificationDecision {
  if (!isPercentCommissionActivatable()) {
    return { action: "no_commission", reason: "percent_core_blocked" };
  }
  if (!input) {
    // Callers that only probe the gate without an event still get a truthful allow signal
    // via accrue on a synthetic one_time first payment — prefer passing a real input.
    return qualifyByInterval(
      { interval: "one_time", event: "first_confirmed_payment", paymentCaptured: true },
      "percent_of_net",
    );
  }
  return qualifyByInterval(input, "percent_of_net");
}

export function percentCommissionRuntimeGate(): {
  status: typeof PERCENT_COMMISSION_STATUS;
  activeBasis: typeof PERCENT_COMMISSION_ACTIVE_BASIS;
  activatable: true;
} {
  return {
    status: PERCENT_COMMISSION_STATUS,
    activeBasis: PERCENT_COMMISSION_ACTIVE_BASIS,
    activatable: true,
  };
}
