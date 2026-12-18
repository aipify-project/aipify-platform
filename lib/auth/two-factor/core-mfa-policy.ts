/**
 * Application-layer mirror of the approved Core MFA policy.
 * Canonical enforcement remains in Core RPCs `user_requires_two_factor` + `get_two_factor_status`.
 *
 * - SUPER / PLATFORM: mandatory MFA (enrollment + AAL2 verification)
 * - APP owners/admins/employees/sellers: email OTP sufficient; Authenticator optional
 *   unless organization policy requires it
 * - Merchant APP Owner/Admin are not Platform administration
 * - Voluntary enrolled Authenticator must NOT force login challenge when not policy-required
 * - Org-enforced MFA (`required`) still gates enrollment + verification
 * - Critical Platform financial ops may step-up when Authenticator is enrolled
 * - Never invent session_verified / AAL2 marks
 * - Never silently delete MFA factors
 */

export type CoreMfaPolicyActor = {
  isPlatformOrSuperAdmin: boolean;
  /** Org policy enforce_all_users */
  orgEnforcesAllUsers?: boolean;
  /** Org policy required_roles includes one of the actor's roles */
  orgRequiresActorRole?: boolean;
};

export function corePolicyRequiresMfaEnrollment(actor: CoreMfaPolicyActor): boolean {
  if (actor.isPlatformOrSuperAdmin) return true;
  if (actor.orgEnforcesAllUsers) return true;
  if (actor.orgRequiresActorRole) return true;
  return false;
}

export function corePolicyNeedsMfaGate(input: {
  authenticated: boolean;
  mfaEnabled: boolean;
  sessionVerified: boolean;
  actor: CoreMfaPolicyActor;
}): { needsEnrollment: boolean; needsVerification: boolean } {
  if (!input.authenticated) {
    return { needsEnrollment: false, needsVerification: false };
  }

  const required = corePolicyRequiresMfaEnrollment(input.actor);

  return {
    needsEnrollment: required && !input.mfaEnabled,
    // Login challenge only when policy requires MFA and a factor is enabled.
    needsVerification: required && input.mfaEnabled && !input.sessionVerified,
  };
}

/**
 * Step-up for critical security / financial operations when Authenticator is enrolled.
 * Does not invent AAL2 — only reads truthful sessionVerified.
 */
export function corePolicyNeedsAuthenticatorStepUp(input: {
  authenticated: boolean;
  mfaEnabled: boolean;
  sessionVerified: boolean;
  actor: CoreMfaPolicyActor;
}): boolean {
  if (!input.authenticated) return false;
  if (!input.actor.isPlatformOrSuperAdmin) return false;
  return input.mfaEnabled && !input.sessionVerified;
}
