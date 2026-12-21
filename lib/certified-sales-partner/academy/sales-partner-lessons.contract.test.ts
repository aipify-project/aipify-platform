import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { SALES_PARTNER_LESSONS } from "./sales-partner-lessons";
import { resolveConfiguredProductDisplayName } from "./product-labels";

const FORBIDDEN = [
  "Merchant",
  "Protected SQL",
  "Core CSP",
  "Eksamensfasit",
  "partner app",
  "partnerappen",
  "YES",
];

test("Sales Partner lessons stay seller-facing and keep stable ids", () => {
  assert.equal(SALES_PARTNER_LESSONS.length, 20);
  assert.equal(SALES_PARTNER_LESSONS[0]?.id, "sp_obj_01");
  assert.equal(SALES_PARTNER_LESSONS[19]?.id, "sp_obj_20");
  for (const lesson of SALES_PARTNER_LESSONS) {
    const blob = JSON.stringify(lesson);
    for (const term of FORBIDDEN) {
      assert.equal(blob.includes(term), false, `${lesson.id} still contains ${term}`);
    }
    assert.equal(blob.includes("Buddy Web"), false, `${lesson.id} still uses Buddy Web`);
    assert.equal(blob.includes("Buddy Business"), false, `${lesson.id} still uses Buddy Business`);
  }
});

test("configured product display names never fall back to raw keys", () => {
  assert.equal(resolveConfiguredProductDisplayName("kompis_web", "no"), "Kompis Web");
  assert.equal(resolveConfiguredProductDisplayName("kompis_bedrift", "en"), "Kompis Bedrift");
  assert.equal(resolveConfiguredProductDisplayName("kompis_web", "en"), "Kompis Web");
  assert.equal(resolveConfiguredProductDisplayName("sales_partner", "en"), "Sales Partner");
  assert.equal(resolveConfiguredProductDisplayName("unknown_sku", "en"), "");
});

test("Studio product-first copy exists in every active locale", () => {
  for (const locale of ["en", "no", "sv", "da", "pl", "uk", "es"]) {
    const academy = JSON.parse(readFileSync(`locales/${locale}/customer-app/academy.json`, "utf8")) as {
      academyStudio?: Record<string, string>;
    };
    const platform = JSON.parse(readFileSync(`locales/${locale}/platform.json`, "utf8")) as {
      academyStudio?: Record<string, string>;
      sellers?: { live?: Record<string, string> };
    };
    for (const key of ["selectProduct", "productFirstHelp", "passMarkLabel", "openOwnProducts", "participantsHelp", "chapterImageUploadUnavailable", "numericUnverified", "prepareLanguageVersion", "translationPlanReady", "translationReviewRequired"]) {
      assert.ok(academy.academyStudio?.[key]?.trim(), `${locale} academy ${key}`);
      assert.ok(platform.academyStudio?.[key]?.trim(), `${locale} platform studio ${key}`);
    }
    assert.ok(platform.sellers?.live?.academyOpenStudio?.trim(), `${locale} academyOpenStudio`);
    assert.equal(
      String(platform.sellers?.live?.academyNoteBody ?? "").toLowerCase().includes("partner app") ||
        String(platform.sellers?.live?.academyNoteBody ?? "").includes("partnerappen"),
      false,
    );
  }
  const studio = readFileSync("components/academy-studio/AcademyStudioPanel.tsx", "utf8");
  assert.match(studio, /AipifyAlert/);
  assert.doesNotMatch(studio, /<select/);
});
