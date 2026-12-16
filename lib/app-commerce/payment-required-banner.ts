/**
 * Global APP top red “Payment required” banner — billing roles only.
 * Stop warning only on verified payment. No invented grace beyond approved recovery.
 */

import {
  decidePaymentRecovery,
  DEFAULT_PAST_DUE_GRACE_DAYS,
  type PaymentRecoveryDecision,
} from "./payment-recovery";

export const PAYMENT_REQUIRED_BANNER_CONTRACT_ID =
  "aipify.app.payment_required_banner.v4" as const;

/** Roles that may see the global payment banner and Betal now CTA. */
export const PAYMENT_REQUIRED_BANNER_BILLING_ROLES = [
  "owner",
  "admin",
  "billing",
] as const;

export type PaymentRequiredBannerBillingRole =
  (typeof PAYMENT_REQUIRED_BANNER_BILLING_ROLES)[number];

export type PaymentRequiredBannerDecision =
  | {
      show: false;
      reason:
        | "role_not_billing"
        | "no_payable_invoices"
        | "subscription_healthy"
        | "verified_paid";
    }
  | {
      show: true;
      severity: "critical";
      tone: "red";
      cta: "pay_now";
      invoicesPath: "/app/settings/billing";
      subscriptionInvoicesPath: "/app/settings/billing";
      /** Hosted Stripe URL must be ownership-checked server-side before open. */
      requiresOwnershipCheckedHostedUrl: true;
      recovery: PaymentRecoveryDecision;
    };

export function decidePaymentRequiredBanner(input: {
  actorRole: string | null | undefined;
  payableInvoiceCount: number;
  stripeSubscriptionStatus?: string | null;
  daysPastDue?: number;
  verifiedPaid?: boolean;
}): PaymentRequiredBannerDecision {
  const role = (input.actorRole ?? "").trim().toLowerCase();
  const isBillingRole = (PAYMENT_REQUIRED_BANNER_BILLING_ROLES as readonly string[]).includes(
    role,
  );
  if (!isBillingRole) {
    return { show: false, reason: "role_not_billing" };
  }
  if (input.verifiedPaid) {
    return { show: false, reason: "verified_paid" };
  }
  const payable = Math.max(0, Math.trunc(input.payableInvoiceCount));
  if (payable < 1) {
    const status = (input.stripeSubscriptionStatus ?? "").trim().toLowerCase();
    if (!status || status === "active" || status === "trialing") {
      return { show: false, reason: "subscription_healthy" };
    }
  }
  if (payable < 1) {
    return { show: false, reason: "no_payable_invoices" };
  }

  const recovery = decidePaymentRecovery({
    stripeSubscriptionStatus: input.stripeSubscriptionStatus ?? "past_due",
    daysPastDue: input.daysPastDue,
    graceDays: DEFAULT_PAST_DUE_GRACE_DAYS,
  });

  return {
    show: true,
    severity: "critical",
    tone: "red",
    cta: "pay_now",
    invoicesPath: "/app/settings/billing",
    subscriptionInvoicesPath: "/app/settings/billing",
    requiresOwnershipCheckedHostedUrl: true,
    recovery,
  };
}
