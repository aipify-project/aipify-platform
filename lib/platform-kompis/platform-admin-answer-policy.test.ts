import assert from "node:assert/strict";
import test from "node:test";
import {
  adaptPlatformAdminAnswerTerminology,
  buildPlatformAdminGuidanceAnswer,
  detectPlatformAdminGuidanceIntent,
  detectPlatformAdminMessageLocale,
  isPlatformAdminKompisWorkspace,
  looksLikeAppPortalGuidance,
  looksLikePlatformAdminGuidance,
  resolvePlatformAdminAnswerLocale,
} from "./platform-admin-answer-policy";

test("Platform Admin workspace gate — APP and partners excluded", () => {
  assert.equal(isPlatformAdminKompisWorkspace("platform"), true);
  assert.equal(isPlatformAdminKompisWorkspace("support"), true);
  assert.equal(isPlatformAdminKompisWorkspace("app"), false);
  assert.equal(isPlatformAdminKompisWorkspace("growth_partner"), false);
  assert.equal(isPlatformAdminKompisWorkspace("public"), false);
});

test("Swedish team-role question answers in message language even when UI is Norwegian", () => {
  const message = "Hur hanterar jag teamroller?";
  assert.equal(detectPlatformAdminMessageLocale(message), "sv");
  assert.equal(
    resolvePlatformAdminAnswerLocale({ message, uiLocale: "no" }),
    "sv",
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

test("Norwegian commission question maps to Platform commission-rates guidance", () => {
  const message = "Hvor legger jeg inn provisjon?";
  assert.equal(detectPlatformAdminMessageLocale(message), "no");
  assert.equal(
    resolvePlatformAdminAnswerLocale({ message, uiLocale: "en" }),
    "no",
  );
  assert.equal(detectPlatformAdminGuidanceIntent(message), "seller_commission_rates");
  const guidance = buildPlatformAdminGuidanceAnswer({
    intent: "seller_commission_rates",
    answerLocale: "no",
    menuLabels: {
      sellers: "Selgere",
      commissionRates: "Provisjonssatser",
      commissions: "Provisjoner",
    },
  });
  assert.match(guidance.answer, /Provisjonssatser|commission-rates/i);
  assert.equal(guidance.sources[0]?.href, "/platform/sellers/commission-rates");
  assert.deepEqual(guidance.actionKeys, [
    "platform.sellersCommissionRates",
    "platform.commissions",
  ]);
  assert.doesNotMatch(guidance.answer, /APP portal/i);
  assert.doesNotMatch(guidance.answer, /invent/i);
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

test("APP portal guidance detector catches generic customer-shell answers", () => {
  assert.equal(looksLikeAppPortalGuidance("Open Billing in the APP portal."), true);
  assert.equal(
    looksLikeAppPortalGuidance(
      "Provisjonssatser konfigureres under Selgere → Provisjonssatser.",
    ),
    false,
  );
});

test("Platform Admin guidance detector catches operator routes in APP answers", () => {
  assert.equal(
    looksLikePlatformAdminGuidance(
      "Seller commission rates are under /platform/sellers/commission-rates.",
    ),
    true,
  );
  assert.equal(
    looksLikePlatformAdminGuidance("Open Billing in your Aipify APP under Settings."),
    false,
  );
});
