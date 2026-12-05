import assert from "node:assert/strict";
import test from "node:test";
import {
  createBootstrapCategoryRegistry,
  isKnownCategoryKey,
  isKnownSubcategoryKey,
  upsertCategoryNode,
} from "./category-registry";
import {
  groupArticlesByKnowledgeIdentity,
  localeAwareImportKey,
  parseKnowledgeIdentityFromSlug,
} from "./knowledge-identity";
import { planKnowledgeCsvImport } from "../csv-import/plan";
import { parseKnowledgeCsvBytes } from "../csv-import/parse";

test("knowledge identity groups locales under one external_id", () => {
  const parsed = parseKnowledgeIdentityFromSlug("pkcsv-faq-workspace-open-no");
  assert.equal(parsed?.externalId, "workspace-open");
  assert.equal(parsed?.locale, "no");
  assert.equal(localeAwareImportKey("Workspace-Open", "NO"), "workspace-open::no");

  const groups = groupArticlesByKnowledgeIdentity([
    { id: "1", slug: "pkcsv-faq-workspace-open-en", title: "EN" },
    { id: "2", slug: "pkcsv-faq-workspace-open-no", title: "NO" },
    { id: "3", slug: "pkcsv-faq-other-en", title: "Other" },
  ]);
  assert.equal(groups.length, 2);
  const workspace = groups.find((g) => g.externalId === "workspace-open");
  assert.equal(workspace?.items.length, 2);
  assert.deepEqual(workspace?.locales.sort(), ["en", "no"]);
});

test("CSV category validation uses dynamic registry including subcategories", () => {
  let registry = createBootstrapCategoryRegistry();
  assert.equal(isKnownCategoryKey(registry, "onboarding"), true);
  registry = upsertCategoryNode(registry, {
    key: "first-login",
    label: "First login",
    parentKey: "onboarding",
  });
  assert.equal(isKnownSubcategoryKey(registry, "onboarding", "first-login"), true);
  assert.equal(isKnownSubcategoryKey(registry, "onboarding", "missing"), false);

  const csv = [
    "external_id,locale,audience_keys,category_key,subcategory_key,product_keys,panel_keys,question,answer,canonical_url,source_ref",
    "ws-1,en,platform_admin,onboarding,first-login,,,Q?,A.,,",
    "ws-1,en,platform_admin,onboarding,first-login,,,Dup?,A.,,",
    "ws-2,en,platform_admin,not-a-cat,,, ,Bad?,A.,,",
  ].join("\n");
  const parsed = parseKnowledgeCsvBytes(new TextEncoder().encode(csv));
  assert.ok("table" in parsed);
  if (!("table" in parsed)) return;
  const plan = planKnowledgeCsvImport({
    kind: "faq",
    fileName: "t.csv",
    table: parsed.table,
    categoryRegistry: registry,
  });
  assert.equal(plan.rows[0]?.status, "ready");
  assert.equal(plan.rows[1]?.status, "duplicate");
  assert.equal(plan.rows[2]?.status, "invalid");
  assert.ok(plan.rows[2]?.issues.some((issue) => issue.code === "unknown_category"));
});
