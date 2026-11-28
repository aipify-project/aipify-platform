import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

function read(rel: string): string {
  return readFileSync(join(process.cwd(), rel), "utf8");
}

assert.match(
  read("app/platform/sellers/materials/page.tsx"),
  /PlatformMarketingMaterialsCenter/,
);
assert.match(
  read("app/app/sales-partner/materials/page.tsx"),
  /SellerMarketingMaterialsCenter/,
);
assert.match(
  read("components/platform/marketing-materials/PlatformMarketingMaterialsCenter.tsx"),
  /MARKETING_MATERIALS_WRITES_ACTIVATED/,
);
assert.match(
  read("components/sales-partner/marketing-materials/SellerMarketingMaterialsCenter.tsx"),
  /\/api\/certified-sales-partner\/materials/,
);
assert.match(read("locales/en/platform.json"), /"marketingMaterials"/);
assert.match(read("locales/no/platform.json"), /Markedsmateriell/);
assert.match(read("locales/es/platform.json"), /"marketingMaterials"/);

console.log("marketing-materials/routes.contract.test.ts: ok");
