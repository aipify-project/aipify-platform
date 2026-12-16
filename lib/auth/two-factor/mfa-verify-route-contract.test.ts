import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

const verify = read("app/api/auth/2fa/verify/route.ts");
const challenge = read("app/api/auth/2fa/challenge/route.ts");
const recovery = read("app/api/auth/2fa/recovery/verify/route.ts");
const form = read("components/auth/TwoFactorVerifyForm.tsx");

assert.match(
  verify,
  /createRouteHandlerSupabaseClient/,
  "TOTP verify must use route-handler cookie carrier",
);
assert.match(verify, /applyCookies/, "TOTP verify must apply auth cookies on response");
assert.match(
  verify,
  /mark_session_two_factor_verified/,
  "TOTP verify must mark session AAL2",
);
assert.ok(
  verify.includes("marked !== true"),
  "TOTP verify must fail closed when session mark does not succeed",
);
assert.equal(
  verify.includes("@/lib/supabase/server"),
  false,
  "TOTP verify must not use Server Component createClient",
);

assert.match(challenge, /createRouteHandlerSupabaseClient/);
assert.match(challenge, /applyCookies/);

assert.match(recovery, /createRouteHandlerSupabaseClient/);
assert.ok(recovery.includes("marked !== true"));

assert.match(form, /markTwoFactorPassed/, "client must mark portal AAL2 before redirect");
assert.match(
  form,
  /autoAttemptedCodeRef\.current = code/,
  "failed verify must latch code to stop Verifying auto-retry loop",
);
assert.equal(
  /autoAttemptedCodeRef\.current = null;\s*return;/.test(form),
  false,
  "must not clear auto-attempt latch on verify error",
);
assert.match(
  form,
  /Reuse boot challenge/,
  "must not remint challenge on every submit (expires open row)",
);
assert.match(form, /invalidateTwoFactorChallengeLatch/);

console.log("mfa-verify-route-contract.test.ts: ok");
