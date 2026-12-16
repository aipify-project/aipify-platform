import assert from "node:assert/strict";
import test from "node:test";
import { upsertDraftLocale } from "@/lib/global-language-center/draft-store";
import { listAuthoritativeEnabledLocalesForFaq } from "@/lib/platform-kompis/locale-contract";
import {
  listKnowledgeActiveLocaleIds,
  listKnowledgeTranslationTargetLocales,
} from "./knowledge-locale-registry";

test("newly activated metadata language appears without editing LOCALES bootstrap", () => {
  const created = upsertDraftLocale({
    id: "fi",
    bcp47: "fi-FI",
    displayName: "Finnish",
    nativeName: "Suomi",
    status: "published",
    customerActive: true,
    publicEnabled: false,
  });
  assert.equal(created.ok, true);

  const ids = listKnowledgeActiveLocaleIds();
  assert.ok(ids.includes("fi"), "active KC locales must include activated fi");
  assert.ok(
    listAuthoritativeEnabledLocalesForFaq().includes("fi"),
    "FAQ authoritative list must include activated fi",
  );

  const targets = listKnowledgeTranslationTargetLocales("no");
  const fi = targets.find((row) => row.id === "fi");
  assert.ok(fi, "Translate with Kompis targets must list fi");
  assert.equal(fi?.translationReadiness, "provider_unsupported");
  assert.ok(!targets.some((row) => row.id === "no"), "source locale excluded from targets");
});

test("inactive metadata language is removed from new targets but bootstrap preserved", () => {
  upsertDraftLocale({
    id: "fi",
    bcp47: "fi-FI",
    displayName: "Finnish",
    nativeName: "Suomi",
    status: "draft",
    customerActive: false,
    publicEnabled: false,
  });
  const ids = listKnowledgeActiveLocaleIds();
  assert.ok(!ids.includes("fi"));
  assert.ok(ids.includes("en"));
  assert.ok(ids.includes("no"));
});
