import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

const routes = [
  "app/api/app/sales-partner/sellers/applications/decide/route.ts",
  "app/api/app/sales-partner/sellers/applications/[id]/route.ts",
  "app/api/app/sales-partner/sellers/route.ts",
  "app/api/app/sales-partner/sellers/invite/route.ts",
  "app/api/app/sales-partner/sellers/invite/accept/route.ts",
  "app/api/app/sales-partner/sellers/activate/route.ts",
  "app/api/app/sales-partner/branding/route.ts",
  "app/api/app/sales-partner/branding/logo/route.ts",
  "app/api/app/sales-partner/capacity/route.ts",
  "app/api/app/sales-partner/activity/route.ts",
  "app/api/app/sales-partner/email/preview/route.ts",
  "app/api/app/sales-partner/email/staging-send/route.ts",
  "app/api/app/sales-partner/materials/route.ts",
  "app/api/app/sales-partner/materials/storage/route.ts",
  "app/api/app/sales-partner/commerce-integrations/import/route.ts",
  "app/api/app/sales-partner/seller-commission-terms/reaccept/route.ts",
  "app/api/app/sales-partner/access-status/route.ts",
];

for (const rel of routes) {
  const source = read(rel);
  assert.doesNotMatch(source, /error:\s*error\.message/);
  assert.doesNotMatch(source, /error:\s*message/);
  assert.doesNotMatch(source, /error:\s*\w+Error\.message/);
  assert.doesNotMatch(source, /detail:\s*error\.message/);
  assert.doesNotMatch(source, /detail:\s*err instanceof Error \? err\.message/);
  assert.doesNotMatch(source, /reason:\s*upsert\.error\.message/);
  if (
    !rel.includes("/email/") &&
    !rel.includes("/materials/")
  ) {
    assert.doesNotMatch(source, /Unauthorized/);
  }
}

const materialsPanel = read("components/app/sales-partner-commercial/SalesPartnerMaterialsLibraryPanel.tsx");
const importPanel = read("components/app/sales-partner-commercial/CommerceProductImportPanel.tsx");
const brandingPanel = read("components/app/sales-partner-commercial/SalesPartnerBrandingSettingsPanel.tsx");
const recruitmentPanel = read("components/app/sales-partner-commercial/SalesPartnerRecruitmentSettingsPanel.tsx");
assert.doesNotMatch(materialsPanel, /setNotice\(body\?\.error \?\?/);
assert.doesNotMatch(materialsPanel, /setNotice\(upsertBody\?\.error \?\?/);
assert.doesNotMatch(materialsPanel, /setNotice\(attachBody\?\.error/);
assert.match(materialsPanel, /body\?\.error === "storage_not_activated" \? labels\.storagePending : labels\.retry/);
assert.doesNotMatch(importPanel, /data\?\.error \?\? labels\.cicImportBlocked/);
assert.doesNotMatch(brandingPanel, /\$\{labels\.retry\} \(\$\{reason\}\)/);
assert.doesNotMatch(recruitmentPanel, /\$\{labels\.retry\} \(\$\{reason\}\)/);
assert.match(materialsPanel, /labels\.retry/);
assert.match(materialsPanel, /labels\.uploadBlocked/);
assert.match(importPanel, /labels\.cicImportBlocked/);
assert.match(brandingPanel, /mapped \?\? labels\.retry/);
const productCommissionPanel = read(
  "components/app/sales-partner-commercial/SalesPartnerProductCommissionPanel.tsx",
);
assert.doesNotMatch(productCommissionPanel, /issues!\.join/);
assert.doesNotMatch(productCommissionPanel, /issues\.join/);
assert.match(productCommissionPanel, /labels\.productCommissionInvalid/);
assert.match(productCommissionPanel, /labels\.productCommissionNeedsPriceCommission/);
assert.match(
  read("components/app/sales-partner-commercial/SalesPartnerProductCommissionPanel.tsx"),
  /error: labels\.productCommissionInvalid/,
);

assert.match(read("app/api/app/sales-partner/sellers/applications/decide/route.ts"), /seller_application_decide_failed/);
assert.match(read("app/api/app/sales-partner/branding/route.ts"), /branding_failed/);
assert.match(read("app/api/app/sales-partner/branding/route.ts"), /branding_save_failed/);
assert.match(read("app/api/app/sales-partner/materials/route.ts"), /materials_write_failed/);
assert.match(read("app/api/app/sales-partner/commerce-integrations/import/route.ts"), /commerce_import_failed/);

for (const rel of [
  "app/api/app/sales-partner/commerce-integrations/catalog/route.ts",
  "app/api/app/sales-partner/commerce-integrations/health/route.ts",
  "app/api/app/sales-partner/commerce-integrations/import/route.ts",
]) {
  const source = read(rel);
  assert.doesNotMatch(source, /detail:\s*(result|live)\.detail/);
  assert.doesNotMatch(source, /detail:\s*result\.detail/);
}
assert.doesNotMatch(
  read("lib/commerce-integration-center/run-live-catalog.ts"),
  /detail:\s*err instanceof Error \? err\.message/,
);

console.log("sanitised-seller-ops-errors.contract.test.ts: ok");
