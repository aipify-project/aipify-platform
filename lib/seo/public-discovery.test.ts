import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PUBLIC_SITEMAP_PATHS_V10 } from "@/lib/marketing/public-customer-journey-v10";
import {
  PUBLIC_SEO_DISCOVERY_ARTICLE_SLUGS,
  PUBLIC_SEO_INTENTIONAL_NOINDEX_PATHS,
  PUBLIC_SEO_SITEMAP_PATHS,
  PUBLIC_SEO_SOURCE_CLAIMS,
  buildBreadcrumbListJsonLd,
  publicSeoCanonicalUrl,
} from "./public-discovery";

assert.equal(publicSeoCanonicalUrl(""), "https://aipify.ai/");
assert.equal(publicSeoCanonicalUrl("/knowledge"), "https://aipify.ai/knowledge");

const crumbs = buildBreadcrumbListJsonLd([
  { name: "Home", path: "/" },
  { name: "Knowledge", path: "/knowledge" },
]);
assert.equal(crumbs["@type"], "BreadcrumbList");
assert.equal((crumbs.itemListElement as unknown[]).length, 2);

assert.ok(PUBLIC_SEO_SITEMAP_PATHS.includes("/sales-partner"));
assert.ok(PUBLIC_SEO_SITEMAP_PATHS.includes("/knowledge"));
assert.equal(PUBLIC_SEO_DISCOVERY_ARTICLE_SLUGS.length, 8);

for (const path of PUBLIC_SEO_INTENTIONAL_NOINDEX_PATHS) {
  assert.equal(
    (PUBLIC_SEO_SITEMAP_PATHS as readonly string[]).includes(path),
    false,
    `noindex path leaked into sitemap SoT: ${path}`,
  );
}

for (const path of PUBLIC_SEO_SITEMAP_PATHS) {
  assert.ok(
    (PUBLIC_SITEMAP_PATHS_V10 as readonly string[]).includes(path),
    `V10 sitemap SoT missing ${path}`,
  );
}

assert.ok(PUBLIC_SEO_SOURCE_CLAIMS.some((c) => c.verification === "dependency"));

const sitemapSrc = readFileSync(join(process.cwd(), "app/sitemap.ts"), "utf8");
const robotsSrc = readFileSync(join(process.cwd(), "app/robots.ts"), "utf8");
assert.match(sitemapSrc, /PUBLIC_SEO_SITEMAP_PATHS/);
assert.match(robotsSrc, /\/knowledge/);
assert.match(robotsSrc, /\/sales-partner/);
assert.match(robotsSrc, /["'`]\/app\/["'`]/);
assert.doesNotMatch(robotsSrc, /Allow:\s*\/app/);

console.log("public-discovery.test.ts: ok");
