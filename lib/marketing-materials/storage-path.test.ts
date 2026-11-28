import assert from "node:assert/strict";
import {
  assertMarketingMaterialsUploadBytes,
  buildMarketingMaterialsObjectPath,
  MARKETING_MATERIALS_OBJECT_PATH_PATTERN,
} from "./storage-path";
import { MARKETING_MATERIALS_STORAGE_ACTIVATED } from "./constants";
import {
  AIPIFY_CORE_PRODUCTION_PROJECT_REF,
  AIPIFY_CORE_STAGING_PROJECT_REF,
  resolveMarketingMaterialsGateCapability,
} from "./activation-gates";

assert.equal(MARKETING_MATERIALS_STORAGE_ACTIVATED, false);
assert.equal(
  resolveMarketingMaterialsGateCapability(
    `https://${AIPIFY_CORE_PRODUCTION_PROJECT_REF}.supabase.co`,
  ).storageActivated,
  false,
);
assert.equal(
  resolveMarketingMaterialsGateCapability(
    `https://${AIPIFY_CORE_STAGING_PROJECT_REF}.supabase.co`,
  ).storageActivated,
  true,
);

const path = buildMarketingMaterialsObjectPath({
  programKey: "aipify_partner_internal",
  materialType: "banner",
  materialId: "11111111-1111-1111-1111-111111111111",
  safeFilename: "hero.png",
});
assert.match(path, MARKETING_MATERIALS_OBJECT_PATH_PATTERN);

assert.throws(
  () =>
    buildMarketingMaterialsObjectPath({
      programKey: "aipify_partner_internal",
      materialType: "banner",
      materialId: "11111111-1111-1111-1111-111111111111",
      safeFilename: "evil.svg",
    }),
  /forbidden_extension/,
);

const pngOk = assertMarketingMaterialsUploadBytes({
  bytes: Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 1, 2, 3]),
  declaredMime: "image/png",
  filename: "hero.png",
});
assert.equal(pngOk.ok, true);

const htmlReject = assertMarketingMaterialsUploadBytes({
  bytes: new TextEncoder().encode("<!DOCTYPE html><html>"),
  declaredMime: "image/png",
  filename: "hero.png",
});
assert.equal(htmlReject.ok, false);
if (!htmlReject.ok) assert.equal(htmlReject.reason, "active_markup_rejected");

const pdfOk = assertMarketingMaterialsUploadBytes({
  bytes: Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]),
  declaredMime: "application/pdf",
  filename: "sheet.pdf",
});
assert.equal(pdfOk.ok, true);

console.log("marketing-materials/storage-path.test.ts: ok");
