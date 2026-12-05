import assert from "node:assert/strict";
import {
  looksLikeRpcIdentifier,
  sanitizeKompisAnswerText,
  sanitizeKompisSourceLabel,
} from "./answer-sanitize";

assert.equal(looksLikeRpcIdentifier("get_knowledge_evolution_center"), true);
assert.equal(looksLikeRpcIdentifier("_platform_kompis_filter_knowledge_internal"), true);
assert.equal(looksLikeRpcIdentifier("Approved knowledge"), false);

const cleaned = sanitizeKompisAnswerText(
  "Use get_knowledge_evolution_center then open Knowledge Center. Also avoid _platform_kompis_filter_knowledge_internal.",
);
assert.doesNotMatch(cleaned, /get_knowledge_evolution_center/);
assert.doesNotMatch(cleaned, /_platform_kompis_filter_knowledge_internal/);
assert.match(cleaned, /Knowledge Center/i);

assert.equal(
  sanitizeKompisSourceLabel("get_unonight_platform_snapshot", "Sources"),
  "Sources",
);
assert.equal(
  sanitizeKompisSourceLabel("Install guide", "Sources"),
  "Install guide",
);

console.log("answer-sanitize.test.ts: ok");
