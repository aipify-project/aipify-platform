import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const sitemapSrc = readFileSync(join(process.cwd(), "app/sitemap.ts"), "utf8");
const robotsSrc = readFileSync(join(process.cwd(), "app/robots.ts"), "utf8");

const forbidden = ["/app", "/platform", "/dashboard", "/super", "/api/"];
for (const path of forbidden) {
  assert.doesNotMatch(
    sitemapSrc,
    new RegExp(`path:\\s*["'\`]${path.replace("/", "\\/")}`),
    `sitemap must not index ${path}`,
  );
}

assert.match(robotsSrc, /["'`]\/app\/["'`]/);
assert.match(robotsSrc, /["'`]\/platform\/["'`]/);
assert.match(robotsSrc, /["'`]\/dashboard\/["'`]/);
assert.match(sitemapSrc, /\/contact\/support/);
assert.match(sitemapSrc, /\/privacy/);

console.log("public-sitemap-guard.test.ts: ok");
