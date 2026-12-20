import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();

const route = readFileSync(join(ROOT, "app/api/marketing/growth-partner-signup/route.ts"), "utf8");
assert.match(route, /resolveGrowthPartnerSignupUser/);
assert.doesNotMatch(route, /auth\.getUser\(\)/);
assert.match(route, /deferDuplicate:\s*true/);
assert.match(route, /recordPublicFormDuplicate/);
assert.match(route, /complete_growth_partner_public_signup/);
assert.match(route, /Authentication required/);

const resolver = readFileSync(join(ROOT, "lib/growth-partner-signup/resolve-signup-user.ts"), "utf8");
assert.match(resolver, /getAuthenticatedUserFromSession/);
assert.match(resolver, /GP_SIGNUP_AUTH_LOOKUP_TIMEOUT_MS/);

const proxy = readFileSync(join(ROOT, "proxy.ts"), "utf8");
assert.match(proxy, /pathname\.startsWith\("\/growth-partners"\)/);
assert.match(proxy, /pathname\.startsWith\("\/seller-application"\)/);

const continuePage = readFileSync(join(ROOT, "app/seller-application/continue/page.tsx"), "utf8");
assert.match(continuePage, /resolveGrowthPartnerSignupUser/);
assert.doesNotMatch(continuePage, /auth\.getUser\(\)/);

const draftRoute = readFileSync(join(ROOT, "app/api/marketing/growth-partner-apply-draft/route.ts"), "utf8");
assert.match(draftRoute, /resolveGrowthPartnerSignupUser/);
assert.doesNotMatch(draftRoute, /auth\.getUser\(\)/);

const form = readFileSync(
  join(ROOT, "components/marketing/growth-partners/GrowthPartnerApplicationForm.tsx"),
  "utf8",
);
assert.match(form, /SellerOnboardingPopup/);
assert.match(form, /submitLockRef/);
assert.doesNotMatch(form, /remainingSellerOnboardingWaitMs/);
assert.match(form, /growth-partner-application-status/);
assert.match(form, /onboardingPhase === "received"/);
assert.match(form, /setOnboardingOpen\(true\)/);
assert.match(form, /onboardingReceived/);
assert.match(form, /errorSignInRequired/);
assert.match(form, /signed-in-reuse/);
assert.doesNotMatch(form, /auth\.getUser\(\)/);

const popup = readFileSync(
  join(ROOT, "components/marketing/growth-partners/SellerOnboardingPopup.tsx"),
  "utf8",
);
assert.match(popup, /kompis_mascot_premium_v2\.png/);
assert.match(popup, /createPortal/);
assert.match(popup, /AipifyOverlayZIndex/);

const no = JSON.parse(readFileSync(join(ROOT, "locales/no/marketing.json"), "utf8")) as {
  growthPartnersPageRedesign: { form: Record<string, string> };
};
assert.equal(no.growthPartnersPageRedesign.form.onboardingThanks, "Takk, {firstName}!");
assert.equal(no.growthPartnersPageRedesign.form.onboardingSetup, "Vi setter nå opp selgerkontoen din.");
assert.equal(
  no.growthPartnersPageRedesign.form.onboardingKompis,
  "Kompis gjør klart arbeidsområdet ditt. Vennligst vent litt, så hjelper vi deg videre.",
);

console.log("seller-apply-auth-session.contract.test.ts: ok");
