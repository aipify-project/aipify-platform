/**
 * Commercial commission policy presentation — Core rules only.
 * Never hardcode prices or settlement percentages.
 */

import { qualifyFixedCommission } from "@/lib/product-catalog/commission-rules";
import {
  isPercentCommissionActivatable,
  PERCENT_COMMISSION_BLOCKED_REASON,
} from "@/lib/product-catalog/percent-commission-contract";

export type SalesPartnerCommissionPolicyRule = {
  id: string;
  decision: string;
};

export function buildSalesPartnerCommissionPolicyRules(): SalesPartnerCommissionPolicyRule[] {
  const monthlyFirst = qualifyFixedCommission({
    interval: "month",
    event: "first_confirmed_payment",
    paymentCaptured: true,
  });
  const monthlySecond = qualifyFixedCommission({
    interval: "month",
    event: "second_confirmed_paid_period",
    paymentCaptured: true,
  });
  const annualFirst = qualifyFixedCommission({
    interval: "year",
    event: "first_confirmed_payment",
    paymentCaptured: true,
  });
  const renewal = qualifyFixedCommission({
    interval: "month",
    event: "renewal",
    paymentCaptured: true,
  });
  const refund = qualifyFixedCommission({
    interval: "month",
    event: "refund",
    paymentCaptured: true,
  });

  return [
    { id: "monthly_first", decision: `${monthlyFirst.action}:${"reason" in monthlyFirst ? monthlyFirst.reason : ""}` },
    { id: "monthly_second", decision: `${monthlySecond.action}:${"reason" in monthlySecond ? monthlySecond.reason : ""}` },
    { id: "annual_first", decision: `${annualFirst.action}:${"reason" in annualFirst ? annualFirst.reason : ""}` },
    { id: "no_renewal", decision: `${renewal.action}:${"reason" in renewal ? renewal.reason : ""}` },
    { id: "refund_reversal", decision: `${refund.action}:${"reason" in refund ? refund.reason : ""}` },
    {
      id: "percent_blocked",
      decision: isPercentCommissionActivatable()
        ? "percent_allowed"
        : `blocked:${PERCENT_COMMISSION_BLOCKED_REASON}`,
    },
    { id: "payout_manual", decision: "manual_payout_only" },
  ];
}
