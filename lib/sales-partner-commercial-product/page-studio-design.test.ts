import assert from "node:assert/strict";
import {
  PAGE_STUDIO_TEMPLATES,
  applyPageStudioTemplate,
  contrastRatio,
  defaultPageStudioDesign,
  embedPageStudioDesignInLocaleVersions,
  ensureReadableHeroText,
  extractPageStudioDesignFromLocaleVersions,
  sanitizeHexColor,
  sanitizePageStudioDesign,
  stripPageStudioMetaFromLocaleVersions,
} from "./page-studio-design";

assert.equal(PAGE_STUDIO_TEMPLATES.length, 6);

const modern = applyPageStudioTemplate("modern");
assert.equal(modern.templateId, "modern");
assert.equal(modern.heroBackground, "#7252de");

assert.equal(sanitizeHexColor("#ABCDef", "#000000"), "#abcdef");
assert.equal(sanitizeHexColor("red", "#123456"), "#123456");

const dirty = sanitizePageStudioDesign({
  templateId: "luxury",
  heroBackground: "nope",
  logoPlacement: "left",
  borderRadius: "sharp",
});
assert.equal(dirty.templateId, "luxury");
assert.equal(dirty.heroBackground, defaultPageStudioDesign().heroBackground);
assert.equal(dirty.logoPlacement, "left");
assert.equal(dirty.borderRadius, "sharp");

assert.ok(contrastRatio("#ffffff", "#000000") > 20);
assert.equal(ensureReadableHeroText("#ffffff", "#ffffff"), "#141925");

const embedded = embedPageStudioDesignInLocaleVersions(
  { no: { headline: "Hei" } },
  applyPageStudioTemplate("nordic"),
);
assert.equal(
  extractPageStudioDesignFromLocaleVersions(embedded).templateId,
  "nordic",
);
const stripped = stripPageStudioMetaFromLocaleVersions(embedded);
assert.equal("_studio" in stripped, false);
assert.equal((stripped as { no?: { headline?: string } }).no?.headline, "Hei");

console.log("page-studio-design.test.ts: ok");
