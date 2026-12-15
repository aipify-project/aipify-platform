/**
 * AIPIFY_CORE_AUTHENTICATION_FINAL_OWNER_POLICY_V1 — application-layer mirror.
 * Canonical enforcement remains in Core RPC `user_requires_two_factor`.
 *
 * - SUPER / PLATFORM administrators: MFA mandatory
 * - APP owners/admins/employees/sellers: email OTP sufficient; TOTP optional
 * - If MFA is enabled on the account, verification is still required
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
    needsVerification: input.mfaEnabled && !input.sessionVerified,
  };
}
