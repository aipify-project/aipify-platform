/**
 * AIPIFY_CORE_AUTHENTICATION_OWNER_POLICY_V2 — application-layer mirror.
 * Canonical enforcement remains in Core RPCs `user_requires_two_factor` + `get_two_factor_status`.
 *
 * - SUPER / PLATFORM administrators: email OTP default; Authenticator optional
 * - APP owners/admins/employees/sellers: email OTP sufficient; TOTP optional
 * - APP: if MFA is enabled, verification remains required
 * - PLATFORM/SUPER: enrolled Authenticator never forces login verification
 * - Never invent session_verified / AAL2 marks
 */

export type CoreMfaPolicyActor = {
  isPlatformOrSuperAdmin: boolean;
  /** Org policy enforce_all_users */
  orgEnforcesAllUsers?: boolean;
  /** Org policy required_roles includes one of the actor's roles */
  orgRequiresActorRole?: boolean;
};

export function corePolicyRequiresMfaEnrollment(actor: CoreMfaPolicyActor): boolean {
  if (actor.isPlatformOrSuperAdmin) return false;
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

  if (input.actor.isPlatformOrSuperAdmin) {
    return {
      needsEnrollment: false,
      needsVerification: false,
    };
  }

  return {
    needsEnrollment: required && !input.mfaEnabled,
    needsVerification: input.mfaEnabled && !input.sessionVerified,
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
