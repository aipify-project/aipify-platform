import assert from "node:assert/strict";
import test from "node:test";
import { parseKnowledgeArticle, parseKnowledgeSearchResult, parseKnowledgeSettings } from "./parse";

test("knowledge articles keep a stored language and leave a missing language empty", () => {
  assert.equal(parseKnowledgeArticle({ language: "no" }).language, "no");
  assert.equal(parseKnowledgeArticle({ language: "  de  " }).language, "de");
  assert.equal(parseKnowledgeArticle({}).language, "");
  assert.equal(parseKnowledgeSearchResult({}).language, "");
});

test("knowledge settings keep stored languages and do not invent English", () => {
  const parsed = parseKnowledgeSettings({
    has_customer: true,
    has_access: true,
    settings: {
      enabled: true,
      default_language: "sv",
      fallback_language: "da",
    },
  });
  assert.equal(parsed.settings?.default_language, "sv");
  assert.equal(parsed.settings?.fallback_language, "da");

  const missing = parseKnowledgeSettings({
    has_customer: true,
    has_access: true,
    settings: { enabled: true },
  });
  assert.equal(missing.settings?.default_language, "");
  assert.equal(missing.settings?.fallback_language, "");
});
