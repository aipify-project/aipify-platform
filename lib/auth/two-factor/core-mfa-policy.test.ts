import assert from "node:assert/strict";
import {
  corePolicyNeedsAuthenticatorStepUp,
  corePolicyNeedsMfaGate,
  corePolicyRequiresMfaEnrollment,
} from "./core-mfa-policy";

assert.equal(
  corePolicyRequiresMfaEnrollment({ isPlatformOrSuperAdmin: true }),
  false,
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

const appOwnerEnabledMfa = corePolicyNeedsMfaGate({
  authenticated: true,
  mfaEnabled: true,
  sessionVerified: false,
  actor: { isPlatformOrSuperAdmin: false },
});
assert.deepEqual(appOwnerEnabledMfa, {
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
  needsEnrollment: false,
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
