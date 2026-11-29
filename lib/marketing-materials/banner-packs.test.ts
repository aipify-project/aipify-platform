import assert from "node:assert/strict";
import {
  buildMarketingBannerPacks,
  isValidHttpsUrl,
} from "./banner-packs";
import type { MarketingMaterialRecord } from "./types";

function banner(
  partial: Partial<MarketingMaterialRecord> & Pick<MarketingMaterialRecord, "id" | "materialKey" | "title">,
): MarketingMaterialRecord {
  return {
    type: "banner",
    status: "published",
    category: "banners",
    productKeys: [],
    locales: ["en"],
    description: null,
    assetPath: "marketing/a/banners/x.png",
    mimeHint: "image/png",
    formatLabel: null,
    dimensions: "1200x628",
    featured: false,
    version: "1.0",
    publishedAt: null,
    withdrawnAt: null,
    updatedAt: "2026-11-29T00:00:00.000Z",
    targetAudience: null,
    emailSubject: null,
    emailBody: null,
    favorite: false,
    ...partial,
  };
}

const packs = buildMarketingBannerPacks([
  banner({
    id: "1",
    materialKey: "spring__en_1200",
    title: "Spring EN",
    productKeys: ["website_kompis"],
    locales: ["en"],
    dimensions: "1200x628",
  }),
  banner({
    id: "2",
    materialKey: "spring__no_1080",
    title: "Spring NO",
    productKeys: ["website_kompis"],
    locales: ["no"],
    dimensions: "1080x1080",
    status: "draft",
  }),
  banner({
    id: "3",
    materialKey: "other__en",
    title: "Other",
    productKeys: ["other_product"],
    locales: ["en"],
  }),
]);

assert.equal(packs.length, 2);
const spring = packs.find((p) => p.campaignKey === "spring");
assert.ok(spring);
assert.equal(spring!.variants.length, 2);
assert.equal(spring!.publishedCount, 1);
assert.equal(spring!.draftCount, 1);
assert.ok(spring!.locales.includes("en"));
assert.ok(spring!.locales.includes("no"));

assert.equal(isValidHttpsUrl("https://aipify.ai/path"), true);
assert.equal(isValidHttpsUrl("http://aipify.ai/path"), false);
assert.equal(isValidHttpsUrl("javascript:alert(1)"), false);

console.log("marketing-materials/banner-packs.test.ts: ok");
