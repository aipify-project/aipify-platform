import assert from "node:assert/strict";
import {
  isDocumentationPath,
  shouldSkipDocsOnlyBuild,
} from "./vercel-ignore-docs-only.mjs";

assert.equal(isDocumentationPath("docs/platform/RESULT.md"), true);
assert.equal(isDocumentationPath("AGENTS.md"), true);
assert.equal(isDocumentationPath("AIPIFY_RESULT.text"), true);
assert.equal(isDocumentationPath(".cursor/rules/example.mdc"), true);
assert.equal(isDocumentationPath("locales/no/customer-app/growthPartners.json"), false);
assert.equal(isDocumentationPath("app/app/sales-partner/products/page.tsx"), false);
assert.equal(
  isDocumentationPath("aipify-core/knowledge/internal-language-model/core.txt"),
  false,
);
assert.equal(isDocumentationPath("lib/marketing/public-website-hosts-v11.ts"), false);
assert.equal(isDocumentationPath("vercel.json"), false);
assert.equal(isDocumentationPath("scripts/vercel-ignore-docs-only.mjs"), false);
assert.equal(isDocumentationPath("package.json"), false);
assert.equal(isDocumentationPath("supabase/migrations/example.sql"), false);

assert.equal(
  shouldSkipDocsOnlyBuild(["docs/platform/NOTE.md", "AGENTS.md", "RESULT.text"]),
  true,
);
assert.equal(shouldSkipDocsOnlyBuild(["docs/platform/NOTE.md", "vercel.json"]), false);
assert.equal(shouldSkipDocsOnlyBuild([]), false);
assert.equal(shouldSkipDocsOnlyBuild(["locales/en/common.json"]), false);

console.log("vercel-ignore-docs-only.test.mjs: ok");
