import assert from "node:assert/strict";
import { resolveProductCatalogLocale } from "./catalog-locale";

assert.equal(resolveProductCatalogLocale("no"), "no");
assert.equal(resolveProductCatalogLocale("nb-NO"), "no");
assert.equal(resolveProductCatalogLocale("en"), "en");
assert.equal(resolveProductCatalogLocale("sv"), "sv");
assert.equal(resolveProductCatalogLocale("fi"), null);
assert.equal(resolveProductCatalogLocale(""), null);
assert.equal(resolveProductCatalogLocale(null), null);

console.log("catalog-locale.test.ts: ok");
