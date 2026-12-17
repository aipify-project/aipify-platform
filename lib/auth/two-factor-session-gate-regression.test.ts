import assert from "node:assert/strict";
import {
  sessionNeedsTwoFactorGate,
  twoFactorRedirectPath,
  type TwoFactorStatus,
} from "./two-factor/requires-2fa";

const policyRequiredNeedsVerification: TwoFactorStatus = {
  authenticated: true,
  enabled: true,
  required: true,
  confirmed_at: "2026-01-01T00:00:00.000Z",
  last_verified_at: "2026-01-01T00:00:00.000Z",
  session_verified: false,
  recovery_codes_remaining: 8,
  needs_enrollment: false,
  needs_verification: true,
};

assert.equal(sessionNeedsTwoFactorGate(policyRequiredNeedsVerification), true);
assert.equal(
  twoFactorRedirectPath(policyRequiredNeedsVerification, "/platform"),
  "/auth/two-factor/verify?next=%2Fplatform",
);

assert.equal(
  twoFactorRedirectPath(
    {
      ...policyRequiredNeedsVerification,
      needs_enrollment: true,
      needs_verification: false,
      enabled: false,
    },
    "/platform",
  ),
  "/auth/two-factor/enroll?required=1&next=%2Fplatform",
);

assert.equal(
  twoFactorRedirectPath(policyRequiredNeedsVerification, "/app/command-center"),
  "/verify-2fa?next=%2Fapp%2Fcommand-center",
);

assert.equal(
  twoFactorRedirectPath(policyRequiredNeedsVerification, "/partners"),
  "/auth/two-factor/verify?next=%2Fpartners",
);
assert.equal(
  twoFactorRedirectPath(
    {
      ...policyRequiredNeedsVerification,
      needs_enrollment: true,
      needs_verification: false,
      enabled: false,
    },
    "/partners",
  ),
  "/auth/two-factor/enroll?required=1&next=%2Fpartners",
);

const verified: TwoFactorStatus = {
  ...policyRequiredNeedsVerification,
  session_verified: true,
  needs_verification: false,
};

assert.equal(sessionNeedsTwoFactorGate(verified), false);
assert.equal(twoFactorRedirectPath(verified, "/app/command-center"), null);

/**
 * CORE LOGIN FINAL REPAIR V2 — voluntary Authenticator enrollment must not
 * block ordinary APP / seller login (required=false).
 * Factors remain enabled; we do not invent AAL2 / session_verified.
 */
const voluntaryEnrollmentLegacyCore: TwoFactorStatus = {
  authenticated: true,
  enabled: true,
  required: false,
  confirmed_at: "2026-01-01T00:00:00.000Z",
  last_verified_at: null,
  session_verified: false,
  recovery_codes_remaining: 8,
  needs_enrollment: false,
  needs_verification: true, // pre-V3 Core still sets this when enabled
};

assert.equal(sessionNeedsTwoFactorGate(voluntaryEnrollmentLegacyCore), false);
assert.equal(
  twoFactorRedirectPath(voluntaryEnrollmentLegacyCore, "/partners"),
  null,
);
assert.equal(
  twoFactorRedirectPath(voluntaryEnrollmentLegacyCore, "/app/sales-partner"),
  null,
);

console.log("two-factor-session-gate-regression.test.ts: all assertions passed");
