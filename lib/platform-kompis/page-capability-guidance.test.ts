import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPageCapabilityGuidance,
  detectPageCapabilityIntent,
  isKnowledgeCenterPath,
} from "./page-capability-guidance";

test("detects Knowledge Center paths", () => {
  assert.equal(isKnowledgeCenterPath("/platform/knowledge/evolution-center"), true);
  assert.equal(isKnowledgeCenterPath("/platform/customers"), false);
});

test("Norwegian public-status question maps to audience capability", () => {
  const intent = detectPageCapabilityIntent(
    "Hvor kan jeg endre status til Public?",
    "/platform/knowledge/evolution-center",
  );
  assert.equal(intent, "kc_audience_public");
  const guidance = buildPageCapabilityGuidance({
    intent: "kc_audience_public",
    message: "Hvor kan jeg endre status til Public?",
    uiLocale: "en",
  });
  assert.match(guidance.answer, /målgruppe|audience/i);
  assert.doesNotMatch(guidance.answer, /support request/i);
  assert.equal(guidance.href, "/platform/knowledge/evolution-center");
});

test("ignores non-KC pages for the same wording", () => {
  assert.equal(
    detectPageCapabilityIntent(
      "Hvor kan jeg endre status til Public?",
      "/platform/customers",
    ),
    null,
  );
});
