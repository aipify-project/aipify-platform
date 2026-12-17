import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  PRODUCT_LIFECYCLE_CORE_RPCS,
  PRODUCT_LIFECYCLE_SQL_CANDIDATE,
} from "./product-lifecycle-core";

const root = process.cwd();
const route = readFileSync(
  join(root, "app/api/platform/sellers/products/lifecycle/route.ts"),
  "utf8",
);
const panel = readFileSync(
  join(root, "components/platform/sellers/CertifiedSellersLivePanel.tsx"),
  "utf8",
);
const table = readFileSync(
  join(root, "components/platform/sellers/UnifiedProductRegisterTable.tsx"),
  "utf8",
);

assert.deepEqual(PRODUCT_LIFECYCLE_CORE_RPCS, [
  "admin_reorder_csp_sales_product",
  "admin_set_csp_sales_product_lifecycle",
  "admin_delete_csp_sales_product_if_safe",
]);
assert.match(route, /PRODUCT_LIFECYCLE_CORE_RPCS\[0\]/);
assert.match(route, /PRODUCT_LIFECYCLE_CORE_RPCS\[1\]/);
assert.match(route, /PRODUCT_LIFECYCLE_CORE_RPCS\[2\]/);
assert.match(route, /action === "reorder"/);
assert.match(route, /action === "set_lifecycle"/);
assert.match(route, /actionRaw === "delete"/);
assert.match(route, /idempotency_required/);
assert.match(route, /confirmation_required/);
assert.match(route, /p_confirmation: true/);

assert.match(panel, /\/api\/platform\/sellers\/products\/lifecycle/);
assert.match(panel, /canReorder=\{listFromCore\}/);
assert.match(panel, /canArchive=\{listFromCore\}/);
assert.match(panel, /action: "reorder"/);
assert.match(panel, /lifecycle_status: "archived"/);

assert.match(table, /canReorder: canReorder && listFromCore/);
assert.match(table, /canArchive: canArchive && listFromCore/);

assert.match(
  readFileSync(join(root, PRODUCT_LIFECYCLE_SQL_CANDIDATE), "utf8"),
  /admin_reorder_csp_sales_product/,
);

console.log("product-lifecycle-route-contract.test.ts: ok");
