/**
 * Six-step connection wizard contract (Phase B).
 * Authorize/test/import never claim success without verified server path.
 * Live authorize availability comes from server authorize-status — never client env.
 */

import type { CicProviderId } from "./types";

export const CIC_WIZARD_STEPS = [
  "select_system",
  "select_account",
  "review_permissions",
  "authorize",
  "test",
  "import_activate",
] as const;

export type CicWizardStepId = (typeof CIC_WIZARD_STEPS)[number];

export type CicWizardStepState = {
  id: CicWizardStepId;
  index: number;
  labelKey:
    | "cicWizardStepSystem"
    | "cicWizardStepAccount"
    | "cicWizardStepPermissions"
    | "cicWizardStepAuthorize"
    | "cicWizardStepTest"
    | "cicWizardStepImport";
};

export const CIC_WIZARD_STEP_DEFS: readonly CicWizardStepState[] = [
  { id: "select_system", index: 1, labelKey: "cicWizardStepSystem" },
  { id: "select_account", index: 2, labelKey: "cicWizardStepAccount" },
  { id: "review_permissions", index: 3, labelKey: "cicWizardStepPermissions" },
  { id: "authorize", index: 4, labelKey: "cicWizardStepAuthorize" },
  { id: "test", index: 5, labelKey: "cicWizardStepTest" },
  { id: "import_activate", index: 6, labelKey: "cicWizardStepImport" },
] as const;

/** Providers with Phase B vertical adapter code. */
export const CIC_PHASE_B_WIZARD_PROVIDERS: readonly CicProviderId[] = [
  "shopify",
  "woocommerce",
] as const;

export function isCicPhaseBWizardProvider(id: CicProviderId): boolean {
  return (CIC_PHASE_B_WIZARD_PROVIDERS as readonly string[]).includes(id);
}

export type CicWizardSession = {
  providerId: CicProviderId | null;
  step: CicWizardStepId;
  /** Display only — never used as an authorize gate. */
  environment: "test" | "live";
  externalAccountLabel: string | null;
  scopesReviewed: boolean;
  merchantConsentAck: boolean;
  /** True only after server-verified authorize. */
  authorizedVerified: boolean;
  /** True only after server health PASS. */
  healthPassed: boolean;
  /**
   * Server authorize-status. null = still loading.
   * Never inferred from browser process.env.
   */
  liveAuthorizeAvailable: boolean | null;
  disabledReasonKey:
    | "cicWizardBlockedNoProvider"
    | "cicWizardBlockedNeedsScopes"
    | "cicWizardBlockedUnavailable"
    | "cicWizardBlockedLoading"
    | "cicWizardBlockedNeedsMerchantConsent"
    | "cicWizardBlockedNeedsServerAuth"
    | "cicWizardBlockedNeedsHealth"
    | "cicWizardBlockedNoLicense"
    | null;
};

export function createCicWizardSession(
  providerId: CicProviderId | null = null,
): CicWizardSession {
  return refreshWizardDisabledReason({
    providerId,
    step: providerId ? "select_account" : "select_system",
    environment: "live",
    externalAccountLabel: null,
    scopesReviewed: false,
    merchantConsentAck: false,
    authorizedVerified: false,
    healthPassed: false,
    liveAuthorizeAvailable: null,
    disabledReasonKey: null,
  });
}

export function advanceCicWizardStep(
  session: CicWizardSession,
): CicWizardSession {
  const idx = CIC_WIZARD_STEPS.indexOf(session.step);
  if (idx < 0 || idx >= CIC_WIZARD_STEPS.length - 1) return session;
  const next = CIC_WIZARD_STEPS[idx + 1]!;
  return refreshWizardDisabledReason({ ...session, step: next });
}

export function retreatCicWizardStep(
  session: CicWizardSession,
): CicWizardSession {
  const idx = CIC_WIZARD_STEPS.indexOf(session.step);
  if (idx <= 0) return session;
  const prev = CIC_WIZARD_STEPS[idx - 1]!;
  return refreshWizardDisabledReason({ ...session, step: prev });
}

export function refreshWizardDisabledReason(
  session: CicWizardSession,
): CicWizardSession {
  let disabledReasonKey: CicWizardSession["disabledReasonKey"] = null;
  if (!session.providerId) {
    disabledReasonKey = "cicWizardBlockedNoProvider";
  } else if (
    session.step === "review_permissions" &&
    !session.scopesReviewed
  ) {
    disabledReasonKey = "cicWizardBlockedNeedsScopes";
  } else if (session.step === "authorize") {
    if (session.liveAuthorizeAvailable === null) {
      disabledReasonKey = "cicWizardBlockedLoading";
    } else if (session.liveAuthorizeAvailable === false) {
      disabledReasonKey = "cicWizardBlockedUnavailable";
    } else if (!session.merchantConsentAck) {
      disabledReasonKey = "cicWizardBlockedNeedsMerchantConsent";
    } else if (!session.authorizedVerified) {
      // Footer Continue waits for successful authorize; primary CTA is Connect.
      disabledReasonKey = "cicWizardBlockedNeedsServerAuth";
    }
  } else if (session.step === "test" && !session.authorizedVerified) {
    disabledReasonKey = "cicWizardBlockedNeedsServerAuth";
  } else if (session.step === "test" && !session.healthPassed) {
    disabledReasonKey = "cicWizardBlockedNeedsHealth";
  } else if (session.step === "import_activate" && !session.healthPassed) {
    disabledReasonKey = "cicWizardBlockedNeedsHealth";
  }
  return { ...session, disabledReasonKey };
}
