import assert from "node:assert/strict";
import {
  buildCommunicationTranslationMatrix,
  communicationLocales,
  communicationTranslationCompleteness,
} from "./communication-translation-admin";

assert.ok(communicationLocales().length >= 7);
assert.ok(communicationLocales(["de", "not a locale"]).includes("de"));
assert.equal(communicationLocales(["de"]).includes("not a locale"), false);

const rows = buildCommunicationTranslationMatrix({
  namespace: "platform.emailStudio",
  keys: [
    { key: "title", sourceText: "Email Studio" },
    { key: "subtitle", sourceText: "Templates and newsletter" },
  ],
});
assert.ok(rows.length >= 14);
const completeness = communicationTranslationCompleteness(rows);
assert.equal(completeness.locales.length, communicationLocales().length);
assert.ok(completeness.approved >= 2);
assert.equal(completeness.agent5Contract.ownerAgents.includes("agent_3_communication_language"), true);

console.log("global-language-center/communication-translation-admin.test.ts: ok");
