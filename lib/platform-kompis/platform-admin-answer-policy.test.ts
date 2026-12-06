import assert from "node:assert/strict";
import test from "node:test";
import {
  adaptPlatformAdminAnswerTerminology,
  buildPlatformAdminGuidanceAnswer,
  detectPlatformAdminGuidanceIntent,
  detectPlatformAdminMessageLocale,
  isPlatformAdminKompisWorkspace,
  resolvePlatformAdminAnswerLocale,
} from "./platform-admin-answer-policy";

test("Platform Admin workspace gate — APP and partners excluded", () => {
  assert.equal(isPlatformAdminKompisWorkspace("platform"), true);
  assert.equal(isPlatformAdminKompisWorkspace("support"), true);
  assert.equal(isPlatformAdminKompisWorkspace("app"), false);
  assert.equal(isPlatformAdminKompisWorkspace("growth_partner"), false);
  assert.equal(isPlatformAdminKompisWorkspace("public"), false);
});

test("Swedish team-role question detects sv; UI locale remains authoritative", () => {
  const message = "Hur hanterar jag teamroller?";
  assert.equal(detectPlatformAdminMessageLocale(message), "sv");
  // Selected UI language is authoritative — message detection must not override it.
  assert.equal(
    resolvePlatformAdminAnswerLocale({ message, uiLocale: "no" }),
    "no",
  );
  assert.equal(
    resolvePlatformAdminAnswerLocale({ message, uiLocale: "sv" }),
    "sv",
  );
  assert.equal(detectPlatformAdminGuidanceIntent(message), "team_roles");
  const guidance = buildPlatformAdminGuidanceAnswer({
    intent: "team_roles",
    answerLocale: "sv",
  });
  assert.match(guidance.answer, /role-access|Rollbehörighet|governance/i);
  assert.equal(guidance.sources[0]?.id, "/platform/governance/role-access");
  assert.doesNotMatch(guidance.answer, /Intelligence-sektionen/i);
  assert.doesNotMatch(guidance.answer, /Aipify Companion/i);
});

test("Norwegian install question maps to Platform installations guidance", () => {
  const message = "Hvordan installerer jeg Aipify?";
  assert.equal(detectPlatformAdminMessageLocale(message), "no");
  assert.equal(detectPlatformAdminGuidanceIntent(message), "install_aipify");
  const guidance = buildPlatformAdminGuidanceAnswer({
    intent: "install_aipify",
    answerLocale: "no",
  });
  assert.match(guidance.answer, /installations|Installasjoner/i);
  assert.equal(guidance.sources[0]?.id, "/platform/installations");
});

test("obsolete APP Companion / Intelligence wording adapted for Platform only", () => {
  const raw =
    "Åpne Aipify Companion fra Intelligence-seksjonen for veiledning.";
  const adapted = adaptPlatformAdminAnswerTerminology(raw, "no");
  assert.doesNotMatch(adapted, /Aipify Companion/);
  assert.doesNotMatch(adapted, /Intelligence-seksjonen/i);
  assert.match(adapted, /Kompis/);
});
