import assert from "node:assert/strict";
import { classifyMaterialStatus, classifyMaterialType, formatLabelFromPath } from "./classify";
import {
  buildOverviewFromMaterials,
  countByType,
  filterPublishedForSeller,
  parseMarketingMaterialRow,
} from "./parse";
import { resolveMarketingMaterialsProgram } from "./program-adapter";
import {
  isAllowedMarketingMaterialsExtension,
  isForbiddenMarketingMaterialsExtension,
  MARKETING_MATERIALS_STORAGE,
} from "./storage-contract";
import {
  AIPIFY_CORE_PRODUCTION_PROJECT_REF,
  AIPIFY_CORE_STAGING_PROJECT_REF,
  resolveMarketingMaterialsGateCapability,
} from "./activation-gates";
import {
  MARKETING_MATERIALS_STORAGE_ACTIVATED,
  MARKETING_MATERIALS_WRITES_ACTIVATED,
} from "./constants";

assert.equal(classifyMaterialType({ category: "email_templates" }), "email");
assert.equal(classifyMaterialType({ category: "social" }), "banner");
assert.equal(classifyMaterialType({ category: "pdf_sheets" }), "file");
assert.equal(classifyMaterialType({ category: "links" }), "link");
assert.equal(classifyMaterialType({ mimeHint: "image/png" }), "banner");
assert.equal(classifyMaterialStatus({ published: true }), "published");
assert.equal(classifyMaterialStatus({ published: false }), "draft");
assert.equal(classifyMaterialStatus({ withdrawnAt: "2026-01-01T00:00:00.000Z" }), "withdrawn");
assert.equal(formatLabelFromPath("/brand/x.png"), "PNG");

const row = parseMarketingMaterialRow({
  id: "11111111-1111-1111-1111-111111111111",
  material_key: "demo-banner",
  category: "social",
  product_keys: ["kompis_web"],
  locales: ["no"],
  title: "Demo",
  description: null,
  asset_path: "/brand/demo.png",
  mime_hint: "image/png",
  version: "1.0",
  published: true,
  published_at: "2026-11-28T00:00:00.000Z",
  withdrawn_at: null,
  updated_at: "2026-11-28T00:00:00.000Z",
});
assert.ok(row);
assert.equal(row.type, "banner");
assert.equal(row.status, "published");

const counts = countByType([row]);
assert.equal(counts.banners, 1);
assert.equal(counts.measured, true);

assert.equal(filterPublishedForSeller([{ ...row, status: "draft" }]).length, 0);
assert.equal(filterPublishedForSeller([row]).length, 1);

const overview = buildOverviewFromMaterials({ materials: [row], backendReady: true });
assert.equal(overview.counts.banners, 1);
// Overview uses runtime Core binding — unbound CI env stays fail-closed.
assert.equal(typeof overview.writersActivated, "boolean");
assert.equal(typeof overview.storageActivated, "boolean");
assert.equal(MARKETING_MATERIALS_WRITES_ACTIVATED, false);
assert.equal(MARKETING_MATERIALS_STORAGE_ACTIVATED, false);

const aipify = resolveMarketingMaterialsProgram();
assert.equal(aipify.ready, true);
const enterprise = resolveMarketingMaterialsProgram({
  requestedProgramKey: "enterprise_acme",
  organizationId: "org-1",
});
assert.equal(enterprise.ready, false);
assert.equal(enterprise.reason, "enterprise_program_contract_not_ready");

assert.equal(isForbiddenMarketingMaterialsExtension("x.html"), true);
assert.equal(isAllowedMarketingMaterialsExtension("banner.png"), true);
assert.equal(isAllowedMarketingMaterialsExtension("evil.svg"), false);

const stagingGate = resolveMarketingMaterialsGateCapability(
  `https://${AIPIFY_CORE_STAGING_PROJECT_REF}.supabase.co`,
);
assert.equal(stagingGate.writersActivated, true);
assert.equal(stagingGate.storageActivated, true);
const productionGate = resolveMarketingMaterialsGateCapability(
  `https://${AIPIFY_CORE_PRODUCTION_PROJECT_REF}.supabase.co`,
);
assert.equal(productionGate.writersActivated, false);
assert.equal(productionGate.storageActivated, false);
void MARKETING_MATERIALS_STORAGE;

console.log("marketing-materials/classify.test.ts: ok");
