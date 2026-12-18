import assert from "node:assert/strict";
import {
  corePolicyNeedsAuthenticatorStepUp,
  corePolicyNeedsMfaGate,
  corePolicyRequiresMfaEnrollment,
} from "./core-mfa-policy";

assert.equal(
  corePolicyRequiresMfaEnrollment({ isPlatformOrSuperAdmin: true }),
  true,
);
assert.equal(
  corePolicyRequiresMfaEnrollment({ isPlatformOrSuperAdmin: false }),
  false,
);
assert.equal(
  corePolicyRequiresMfaEnrollment({
    isPlatformOrSuperAdmin: false,
    orgEnforcesAllUsers: true,
  }),
  true,
);

const appOwnerNoMfa = corePolicyNeedsMfaGate({
  authenticated: true,
  mfaEnabled: false,
  sessionVerified: false,
  actor: { isPlatformOrSuperAdmin: false },
});
assert.deepEqual(appOwnerNoMfa, {
  needsEnrollment: false,
  needsVerification: false,
});

/** Voluntary enrolled Authenticator must not block ordinary APP/seller login. */
const appOwnerEnabledMfaOptional = corePolicyNeedsMfaGate({
  authenticated: true,
  mfaEnabled: true,
  sessionVerified: false,
  actor: { isPlatformOrSuperAdmin: false },
});
assert.deepEqual(appOwnerEnabledMfaOptional, {
  needsEnrollment: false,
  needsVerification: false,
});

/** Org-enforced MFA still requires verification when enrolled. */
const appOwnerOrgEnforced = corePolicyNeedsMfaGate({
  authenticated: true,
  mfaEnabled: true,
  sessionVerified: false,
  actor: {
    isPlatformOrSuperAdmin: false,
    orgEnforcesAllUsers: true,
  },
});
assert.deepEqual(appOwnerOrgEnforced, {
  needsEnrollment: false,
  needsVerification: true,
});

const platformNoMfa = corePolicyNeedsMfaGate({
  authenticated: true,
  mfaEnabled: false,
  sessionVerified: false,
  actor: { isPlatformOrSuperAdmin: true },
});
assert.deepEqual(platformNoMfa, {
  needsEnrollment: true,
  needsVerification: false,
});

const platformEnabled = corePolicyNeedsMfaGate({
  authenticated: true,
  mfaEnabled: true,
  sessionVerified: false,
  actor: { isPlatformOrSuperAdmin: true },
});
assert.deepEqual(platformEnabled, {
  needsEnrollment: false,
  needsVerification: true,
});

const platformVerified = corePolicyNeedsMfaGate({
  authenticated: true,
  mfaEnabled: true,
  sessionVerified: true,
  actor: { isPlatformOrSuperAdmin: true },
});
assert.deepEqual(platformVerified, {
  needsEnrollment: false,
  needsVerification: false,
});

assert.equal(
  corePolicyNeedsAuthenticatorStepUp({
    authenticated: true,
    mfaEnabled: true,
    sessionVerified: false,
    actor: { isPlatformOrSuperAdmin: true },
  }),
  true,
);
assert.equal(
  corePolicyNeedsAuthenticatorStepUp({
    authenticated: true,
    mfaEnabled: true,
    sessionVerified: true,
    actor: { isPlatformOrSuperAdmin: true },
  }),
  false,
);
assert.equal(
  corePolicyNeedsAuthenticatorStepUp({
    authenticated: true,
    mfaEnabled: false,
    sessionVerified: false,
    actor: { isPlatformOrSuperAdmin: true },
  }),
  false,
);

console.log("core-mfa-policy.test.ts: all assertions passed");
