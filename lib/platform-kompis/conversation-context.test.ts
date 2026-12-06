import assert from "node:assert/strict";
import {
  inferConversationTopic,
  isContextualFollowUpQuery,
  parseBoundedConversationHistory,
  resolveConversationIntent,
  KOMPIS_CONVERSATION_HISTORY_MAX_TURNS,
} from "./conversation-context";

assert.deepEqual(parseBoundedConversationHistory(null), []);
assert.deepEqual(parseBoundedConversationHistory("x"), []);
assert.deepEqual(
  parseBoundedConversationHistory([
    { role: "user", content: "Hello" },
    { role: "system", content: "nope" },
    { role: "assistant", content: "Hi" },
  ]),
  [
    { role: "user", content: "Hello" },
    { role: "assistant", content: "Hi" },
  ],
);

const oversized = Array.from({ length: 20 }, (_, i) => ({
  role: i % 2 === 0 ? "user" : "assistant",
  content: `turn ${i}`,
}));
assert.equal(
  parseBoundedConversationHistory(oversized).length,
  KOMPIS_CONVERSATION_HISTORY_MAX_TURNS,
);

assert.equal(isContextualFollowUpQuery("Hvor søker jeg?"), true);
assert.equal(isContextualFollowUpQuery("Hvor finner jeg dem?"), true);
assert.equal(isContextualFollowUpQuery("Hva må jeg gjøre etterpå?"), true);
assert.equal(isContextualFollowUpQuery("Hvor søker jeg for å bli selger?"), false);

const sellerHistory = [
  { role: "user" as const, content: "Hvor søker jeg for å bli selger?" },
  {
    role: "assistant" as const,
    content: "Aipify Seller er Aipify sitt eget selgerprogram. Søk via Growth Partners.",
  },
];
assert.equal(inferConversationTopic(sellerHistory), "public_seller");
assert.deepEqual(
  resolveConversationIntent({
    message: "Hvor søker jeg?",
    history: sellerHistory,
    workspace: "public",
  }),
  { kind: "public_seller" },
);

const agreementsHistory = [
  { role: "user" as const, content: "Hvilke avtaler har vi med kundene våre?" },
  {
    role: "assistant" as const,
    content: "Kundeavtaler åpnes under Salg og økonomi → Kundeavtaler.",
  },
];
assert.equal(inferConversationTopic(agreementsHistory), "platform_agreements");
assert.deepEqual(
  resolveConversationIntent({
    message: "Hvor finner jeg dem?",
    history: agreementsHistory,
    workspace: "platform",
  }),
  { kind: "platform_agreements" },
);

const designHistory = [
  { role: "user" as const, content: "Hvordan aktiverer jeg Design Pack?" },
  {
    role: "assistant" as const,
    content: "Design Pack aktiveres per nettsted via Design Studio.",
  },
];
assert.equal(inferConversationTopic(designHistory), "app_design_pack");
assert.deepEqual(
  resolveConversationIntent({
    message: "Hvor finner jeg det?",
    history: designHistory,
    workspace: "app",
  }),
  { kind: "app_design_pack" },
);

console.log("conversation-context.test.ts: ok");
