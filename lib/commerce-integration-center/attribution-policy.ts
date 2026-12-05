/**
 * Attribution conflict / window policy — configurable proposal only.
 * Does NOT activate economic writers or ledger mutations.
 * Commission requires verified order lines + payment evidence (Agent 1 handoff).
 */

export const CIC_ATTRIBUTION_POLICY_VERSION = "proposal_v1" as const;

export type CicAttributionTouchModel = "first_eligible_click" | "last_eligible_click";

export type CicAttributionPolicyProposal = {
  version: typeof CIC_ATTRIBUTION_POLICY_VERSION;
  /** Soft proposal — owner YES required before economic activation. */
  economicActivation: "not_activated";
  touchModel: CicAttributionTouchModel;
  /** Calendar days after click for eligibility; null = unset (invalid for activation). */
  windowDays: number | null;
  requireConsent: true;
  requireCheckoutMetadata: true;
  /** Clicks alone never earn commission. */
  commissionFromClickAlone: false;
  /** Payment alone without attributable order lines is insufficient. */
  commissionFromPaymentAlone: false;
  requireVerifiedOrderLines: true;
  allowCrossDevice: false;
  duplicateEventPolicy: "dedupe_by_provider_event_id";
  refundChargebackPolicy: "audit_counter_entry_preserve_history";
  conflictPolicy: "hold_for_manual_review";
};

export type CicAttributionEvidence = {
  redirectTokenPresent: boolean;
  consentGranted: boolean | null;
  checkoutMetadataPresent: boolean;
  verifiedOrderLineCount: number;
  paymentVerified: boolean;
  withinWindow: boolean | null;
  duplicateOfExisting: boolean;
};

export type CicAttributionDecision =
  | {
      eligible: true;
      reason: "verified_order_lines_and_payment";
      policyVersion: typeof CIC_ATTRIBUTION_POLICY_VERSION;
    }
  | {
      eligible: false;
      reason:
        | "missing_redirect_token"
        | "consent_denied_or_unknown"
        | "missing_checkout_metadata"
        | "no_verified_order_lines"
        | "payment_not_verified"
        | "outside_attribution_window"
        | "duplicate_event"
        | "policy_not_economically_activated";
      policyVersion: typeof CIC_ATTRIBUTION_POLICY_VERSION;
    };

export function defaultCicAttributionPolicyProposal(
  overrides?: Partial<
    Pick<CicAttributionPolicyProposal, "touchModel" | "windowDays">
  >,
): CicAttributionPolicyProposal {
  // windowDays defaults to unset — 30 days is a proposal option, not approved permanent policy.
  const windowDays =
    overrides?.windowDays === undefined
      ? null
      : overrides.windowDays == null
        ? null
        : Number.isInteger(overrides.windowDays) &&
            overrides.windowDays > 0 &&
            overrides.windowDays <= 365
          ? overrides.windowDays
          : null;

  return {
    version: CIC_ATTRIBUTION_POLICY_VERSION,
    economicActivation: "not_activated",
    touchModel: overrides?.touchModel ?? "last_eligible_click",
    windowDays,
    requireConsent: true,
    requireCheckoutMetadata: true,
    commissionFromClickAlone: false,
    commissionFromPaymentAlone: false,
    requireVerifiedOrderLines: true,
    allowCrossDevice: false,
    duplicateEventPolicy: "dedupe_by_provider_event_id",
    refundChargebackPolicy: "audit_counter_entry_preserve_history",
    conflictPolicy: "hold_for_manual_review",
  };
}

/**
 * Evaluate attribution eligibility under the proposal.
 * Always fail-closed on economicActivation until separate owner YES.
 */
export function evaluateCicAttributionEligibility(
  policy: CicAttributionPolicyProposal,
  evidence: CicAttributionEvidence,
): CicAttributionDecision {
  if (policy.economicActivation !== "not_activated") {
    return {
      eligible: false,
      reason: "policy_not_economically_activated",
      policyVersion: policy.version,
    };
  }

  // Proposal is not economically activated — never return eligible:true for ledger use.
  // Surface the first blocking evidence reason for UI/diagnostics.
  if (evidence.duplicateOfExisting) {
    return {
      eligible: false,
      reason: "duplicate_event",
      policyVersion: policy.version,
    };
  }
  if (!evidence.redirectTokenPresent) {
    return {
      eligible: false,
      reason: "missing_redirect_token",
      policyVersion: policy.version,
    };
  }
  if (evidence.consentGranted !== true) {
    return {
      eligible: false,
      reason: "consent_denied_or_unknown",
      policyVersion: policy.version,
    };
  }
  if (!evidence.checkoutMetadataPresent) {
    return {
      eligible: false,
      reason: "missing_checkout_metadata",
      policyVersion: policy.version,
    };
  }
  if (evidence.verifiedOrderLineCount < 1) {
    return {
      eligible: false,
      reason: "no_verified_order_lines",
      policyVersion: policy.version,
    };
  }
  if (!evidence.paymentVerified) {
    return {
      eligible: false,
      reason: "payment_not_verified",
      policyVersion: policy.version,
    };
  }
  if (evidence.withinWindow === false) {
    return {
      eligible: false,
      reason: "outside_attribution_window",
      policyVersion: policy.version,
    };
  }

  return {
    eligible: false,
    reason: "policy_not_economically_activated",
    policyVersion: policy.version,
  };
}
