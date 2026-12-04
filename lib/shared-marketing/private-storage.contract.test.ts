import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  SALES_PARTNER_PRIVATE_STORAGE,
  SALES_PARTNER_PRIVATE_STORAGE_ACTIVATED,
  SALES_PARTNER_PRIVATE_STORAGE_SQL_CANDIDATES,
} from "./private-storage-contract";

assert.equal(SALES_PARTNER_PRIVATE_STORAGE_ACTIVATED, false);
assert.equal(SALES_PARTNER_PRIVATE_STORAGE.bucket, "sales-partner-private");
assert.equal(SALES_PARTNER_PRIVATE_STORAGE.noPublicRawPaths, true);
assert.equal(SALES_PARTNER_PRIVATE_STORAGE.noServiceRoleToClient, true);
assert.equal(SALES_PARTNER_PRIVATE_STORAGE.isolateGrowthPartnersFromMerchant, true);
assert.equal(SALES_PARTNER_PRIVATE_STORAGE.signedDownloadTtlSeconds, 120);

for (const rel of Object.values(SALES_PARTNER_PRIVATE_STORAGE_SQL_CANDIDATES)) {
  const abs = join(process.cwd(), rel);
  const sql = readFileSync(abs, "utf8");
  assert.match(sql, /PREPARED_ONLY|do not apply/i);
  const sha = createHash("sha256").update(sql).digest("hex");
  assert.equal(sha.length, 64);
  console.log(`SHA256 ${rel} = ${sha}`);
}

const route = readFileSync(
  join(process.cwd(), "app/api/app/sales-partner/materials/storage/route.ts"),
  "utf8",
);
assert.match(route, /createSignedUploadUrl|createSignedUrl/);
assert.doesNotMatch(route, /SUPABASE_SERVICE_ROLE_KEY/);
assert.match(route, /authorize_sales_partner_merchant_material_download/);

console.log("shared-marketing/private-storage.contract.test.ts: ok");
