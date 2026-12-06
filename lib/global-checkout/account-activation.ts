/**
 * Post-payment account activation contract.
 * License activates only from verified Stripe webhook — never from success URL / session id alone.
 * New buyers get a time-limited one-time activation that proves email control.
 * Same email is never enough to attach a purchase to an existing organization.
 */

import type { PublicCheckoutStatusCode } from "./error-codes";
import type { GlobalCheckoutProductFamily } from "./package-matrix";

export const ACCOUNT_ACTIVATION_POLICY = {
  successUrlIsPaymentProof: false,
  sessionIdAloneActivatesLicense: false,
  passwordNeverSentByEmail: true,
  requiresEmailControlProof: true,
  requiresAuthAndRoleForExistingOrgAttach: true,
  autoMergeByEmail: false,
  autoMergeByDomain: false,
  autoMergeByOrgNumber: false,
  activationTokenTtlMinutes: 60,
  incompleteProfileBlocksAppOperations: true,
  preservesPaidPurchaseOnActivationFailure: true,
  reusesAppAuthAnd2faPolicy: true,
} as const;

export type ActivationBuyerKind = "new_customer" | "existing_authenticated";

export type ActivationRecord = {
  purchaseRef: string;
  productFamily: GlobalCheckoutProductFamily;
  planKey: string;
  paymentVerified: boolean;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  stripeInvoiceId: string | null;
  entitlementId: string | null;
  buyerKind: ActivationBuyerKind;
  emailVerified: boolean;
  profileComplete: boolean;
  organizationBound: boolean;
  status: PublicCheckoutStatusCode;
};

export type ActivationDecision =
  | {
      ok: true;
      nextStatus: PublicCheckoutStatusCode;
      mayEnterApp: boolean;
      requiresProfileCompletion: boolean;
      message: string;
    }
  | {
      ok: false;
      error:
        | "payment_not_verified"
        | "activation_email_unverified"
        | "activation_conflict"
        | "activation_token_invalid"
        | "activation_token_expired";
      nextStatus: PublicCheckoutStatusCode;
      mayEnterApp: false;
      message: string;
    };

/** Derive customer-visible status after webhook / activation steps. */
export function resolveActivationStatus(record: ActivationRecord): PublicCheckoutStatusCode {
  if (!record.paymentVerified) return "payment_failed";
  if (record.status === "checkout_cancelled") return "checkout_cancelled";
  if (record.organizationBound && record.profileComplete && record.emailVerified) {
    return "activation_complete";
  }
  if (record.paymentVerified && !record.profileComplete) return "activation_incomplete_profile";
  if (record.paymentVerified && !record.emailVerified) return "activation_pending";
  if (record.paymentVerified) return "payment_received";
  return "activation_pending";
}

export function decideActivationStep(input: {
  record: ActivationRecord;
  tokenValid: boolean;
  tokenExpired: boolean;
  emailControlProven: boolean;
  existingOrgAttachRequested: boolean;
  existingOrgAuthorized: boolean;
}): ActivationDecision {
  if (!input.record.paymentVerified) {
    return {
      ok: false,
      error: "payment_not_verified",
      nextStatus: "payment_failed",
      mayEnterApp: false,
      message: "Payment is not verified. License stays inactive.",
    };
  }

  if (input.tokenExpired) {
    return {
      ok: false,
      error: "activation_token_expired",
      nextStatus: "recovery_required",
      mayEnterApp: false,
      message: "Activation link expired. Paid purchase is preserved for recovery.",
    };
  }

  if (!input.tokenValid) {
    return {
      ok: false,
      error: "activation_token_invalid",
      nextStatus: "recovery_required",
      mayEnterApp: false,
      message: "Activation token is invalid.",
    };
  }

  if (!input.emailControlProven) {
    return {
      ok: false,
      error: "activation_email_unverified",
      nextStatus: "activation_pending",
      mayEnterApp: false,
      message: "Email control must be verified before workspace access.",
    };
  }

  if (input.existingOrgAttachRequested && !input.existingOrgAuthorized) {
    return {
      ok: false,
      error: "activation_conflict",
      nextStatus: "recovery_required",
      mayEnterApp: false,
      message:
        "Purchase cannot attach to an existing organization without authenticated role authorization.",
    };
  }

  const next = resolveActivationStatus({
    ...input.record,
    emailVerified: true,
    organizationBound: input.existingOrgAttachRequested
      ? input.existingOrgAuthorized
      : input.record.organizationBound || input.record.buyerKind === "new_customer",
  });

  return {
    ok: true,
    nextStatus: next,
    mayEnterApp: next === "activation_complete",
    requiresProfileCompletion: next === "activation_incomplete_profile",
    message:
      next === "activation_complete"
        ? "Account activated with the purchased product."
        : "Payment verified. Complete required profile fields to finish activation.",
  };
}

/** Webhook / redirect honesty — success URL never grants entitlement. */
export function interpretPublicCheckoutReturn(input: {
  queryCheckout?: string | null;
  querySessionId?: string | null;
  paymentVerifiedFromWebhook: boolean;
}): {
  licenseActive: boolean;
  status: PublicCheckoutStatusCode;
  reason: string;
} {
  if (input.queryCheckout === "cancelled") {
    return {
      licenseActive: false,
      status: "checkout_cancelled",
      reason: "Buyer cancelled before verified payment.",
    };
  }
  if (!input.paymentVerifiedFromWebhook) {
    return {
      licenseActive: false,
      status: "activation_pending",
      reason: "Redirect or session id alone is not payment proof.",
    };
  }
  return {
    licenseActive: false,
    status: "payment_received",
    reason: "Payment verified via webhook; activation still required.",
  };
}
