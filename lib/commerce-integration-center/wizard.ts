/**
 * Six-step connection wizard contract (Phase B).
 * Authorize/test/import never claim success without verified server path.
 */

import type { CicProviderId } from "./types";
import { CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED } from "./live-oauth-vault-gate";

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
  /** Customer-facing step title key suffix under settings.cicWizard* */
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

/** Providers with Phase B vertical adapter code (mock-backed until YES). */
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
  environment: "test" | "live";
  externalAccountLabel: string | null;
  scopesReviewed: boolean;
  /** Merchant explicitly consents before live authorize/vault write. */
  merchantConsentAck: boolean;
  /** True only after server-verified authorize — never set from client alone. */
  authorizedVerified: boolean;
  /** True only after server health PASS. */
  healthPassed: boolean;
  /** Concrete reason when primary CTA is disabled. */
  disabledReasonKey:
    | "cicWizardBlockedNoProvider"
    | "cicWizardBlockedNeedsScopes"
    | "cicWizardBlockedAwaitingAuthYes"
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
    environment: CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED ? "live" : "test",
    externalAccountLabel: null,
    scopesReviewed: false,
    merchantConsentAck: false,
    authorizedVerified: false,
    healthPassed: false,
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
  const live = CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED;
  let disabledReasonKey: CicWizardSession["disabledReasonKey"] = null;
  if (!session.providerId) {
    disabledReasonKey = "cicWizardBlockedNoProvider";
  } else if (
    session.step === "review_permissions" &&
    !session.scopesReviewed
  ) {
    disabledReasonKey = "cicWizardBlockedNeedsScopes";
  } else if (session.step === "authorize") {
    if (!live) {
      disabledReasonKey = "cicWizardBlockedAwaitingAuthYes";
    } else if (!session.merchantConsentAck) {
      disabledReasonKey = "cicWizardBlockedNeedsMerchantConsent";
    } else if (!session.authorizedVerified) {
      disabledReasonKey = "cicWizardBlockedNeedsServerAuth";
    }
  } else if (session.step === "test" && !session.authorizedVerified) {
    disabledReasonKey = live
      ? "cicWizardBlockedNeedsServerAuth"
      : "cicWizardBlockedAwaitingAuthYes";
  } else if (session.step === "test" && !session.healthPassed) {
    disabledReasonKey = "cicWizardBlockedNeedsHealth";
  } else if (session.step === "import_activate" && !session.healthPassed) {
    disabledReasonKey = "cicWizardBlockedNeedsHealth";
  }
  // select_system / select_account / reviewed permissions: continue allowed
  return { ...session, disabledReasonKey };
}
