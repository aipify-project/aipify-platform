import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = process.cwd();

test("growth-partner signup route delivers confirmation email after RPC success", () => {
  const route = readFileSync(
    join(root, "app/api/marketing/growth-partner-signup/route.ts"),
    "utf8",
  );
  assert.match(route, /deliverGpSellerConfirmationEmail/);
  assert.match(route, /application_received/);
  assert.match(route, /notifyGpAdminsOfNewApplication/);
  assert.match(route, /application_reference/);
  assert.match(route, /email_delivery/);
  // Must not fail the application when email fails
  assert.match(route, /Application is already stored/);
});

test("confirmation email module reuses CSP Resend transport (no parallel engine)", () => {
  const mod = readFileSync(
    join(root, "lib/growth-partner-signup/confirmation-email.ts"),
    "utf8",
  );
  assert.match(mod, /sendCspOnboardingEmail/);
  assert.match(mod, /isCspOnboardingEmailConfigured/);
  assert.doesNotMatch(mod, /nodemailer|createTransport|smtp:\/\//i);
  assert.doesNotMatch(mod, /input\.locale \?\? "en"/);
  assert.match(mod, /outcome: "locale_unavailable"/);
});
