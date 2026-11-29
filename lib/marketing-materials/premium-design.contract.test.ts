import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  MARKETING_BANNER_ALL_PRESETS,
  MARKETING_BANNER_RECOMMENDED_PRESETS,
  matchBannerFormat,
  parseBannerDimensions,
  validateBannerDimensionsAgainstPreset,
} from "./banner-formats";
import {
  MARKETING_MATERIALS_PUBLIC_EMBED_ACTIVATED,
  resolveMarketingMaterialsPublicEmbedStatus,
} from "./embed-delivery";
import {
  getMarketingMaterialLocaleDefinitions,
  isLocaleAllowedForNewPublish,
  listActiveMarketingMaterialLocales,
  preferMaterialLocaleForUi,
} from "./material-locales";
import {
  buildMarketingReferralHtml,
  looksLikePrivateSignedUrl,
} from "./referral-html";

const root = process.cwd();

assert.equal(MARKETING_BANNER_RECOMMENDED_PRESETS.length, 5);
assert.ok(MARKETING_BANNER_ALL_PRESETS.length >= 9);
assert.equal(matchBannerFormat(1200, 628).presetId, "1200x628");
assert.equal(parseBannerDimensions("1080 × 1080 px")?.width, 1080);
assert.equal(
  validateBannerDimensionsAgainstPreset({
    width: 1000,
    height: 1000,
    presetId: "1080x1080",
  }).ok,
  false,
);

const base = getMarketingMaterialLocaleDefinitions();
assert.ok(base.length >= 8);
const withExtra = getMarketingMaterialLocaleDefinitions({
  extraActive: [{ id: "fi", displayName: "Suomi", flagSrc: null }],
  inactiveIds: ["uk"],
});
assert.ok(withExtra.some((row) => row.id === "fi" && row.active));
assert.equal(isLocaleAllowedForNewPublish("uk", { inactiveIds: ["uk"] }), false);
assert.ok(
  listActiveMarketingMaterialLocales({
    extraActive: [{ id: "fi", displayName: "Suomi" }],
  }).some((r) => r.id === "fi"),
);
const pref = preferMaterialLocaleForUi({ uiLocale: "no", publishedLocales: ["en", "sv"] });
assert.equal(pref.missingPreferred, true);
assert.deepEqual(pref.alternatives, ["en", "sv"]);

assert.equal(MARKETING_MATERIALS_PUBLIC_EMBED_ACTIVATED, false);
assert.equal(resolveMarketingMaterialsPublicEmbedStatus().activated, false);
assert.equal(
  looksLikePrivateSignedUrl(
    "https://example.supabase.co/storage/v1/object/sign/marketing-materials/x?token=abc",
  ),
  true,
);
const blocked = buildMarketingReferralHtml({
  personalSalesHref: "https://aipify.ai/p/csp-0123456789ab/kompis_bedrift?channel=referral_link",
  imageSrc: "https://cdn.aipify.ai/banners/demo.jpg",
  alt: "Aipify",
});
assert.equal(blocked.ok, false);
if (!blocked.ok) assert.equal(blocked.reason, "embed_disabled");

const linkOnly = buildMarketingReferralHtml({
  personalSalesHref: "/p/csp-0123456789ab/kompis_bedrift?channel=referral_link",
  imageSrc: null,
  alt: "Aipify",
});
assert.equal(linkOnly.ok, true);
if (linkOnly.ok) {
  assert.match(linkOnly.html, /rel="sponsored noopener noreferrer"/);
  assert.doesNotMatch(linkOnly.html, /<img /);
}

const seller = readFileSync(
  join(root, "components/sales-partner/marketing-materials/SellerMarketingMaterialsCenter.tsx"),
  "utf8",
);
assert.match(seller, /MARKETING_BANNER_RECOMMENDED_PRESETS/);
assert.match(seller, /buildMarketingReferralHtml/);
assert.match(seller, /isMarketingMaterialsPublicEmbedActivated/);
assert.match(seller, /preferMaterialLocaleForUi/);
assert.doesNotMatch(seller, /cdn\.aipify\.ai\/banners\/kompis-bedrift_no_1200x628/);
assert.doesNotMatch(seller, /SP-8F3K2M/);

const platform = readFileSync(
  join(root, "components/platform/marketing-materials/PlatformMarketingMaterialsCenter.tsx"),
  "utf8",
);
assert.match(platform, /onDrop/);
assert.match(platform, /materials\/storage/);
assert.match(platform, /materials\/categories/);
assert.match(platform, /buildMarketingBannerPacks/);
assert.match(platform, /readImageDimensionsFromFile/);
assert.match(platform, /labels\.settings\./);
assert.doesNotMatch(platform, /\bStorage YES\b/);
assert.doesNotMatch(platform, /\bYES\b/);

const en = JSON.parse(readFileSync(join(root, "locales/en/platform.json"), "utf8")) as {
  marketingMaterials: { gates: Record<string, string>; premium: Record<string, string> };
};
assert.doesNotMatch(en.marketingMaterials.gates.writesOffBody, /\bYES\b/);
assert.doesNotMatch(en.marketingMaterials.gates.storageOffBody, /\bYES\b/);
assert.ok(en.marketingMaterials.premium.copyHtml);

console.log("premium-design.contract.test.ts: PASS");
