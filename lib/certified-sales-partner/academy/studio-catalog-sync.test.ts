import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function read(rel: string): string {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

test("studio catalog sync soft-fails when RPC missing and never invents success", () => {
  const src = read("lib/certified-sales-partner/academy/studio-catalog-sync.ts");
  assert.match(src, /csp_sync_academy_studio_to_seller_catalog/);
  assert.match(src, /csp_unpublish_seller_catalog_course/);
  assert.match(src, /rpcUnavailable:\s*true/);
  assert.match(src, /isMissingRpc/);
  assert.match(src, /p_issuer_kind/);
  assert.match(src, /p_issuer_organization_id/);
});

test("academy studio actions soft-call seller catalog sync on publish", () => {
  const src = read("app/api/academy-studio/actions/route.ts");
  assert.match(src, /syncStudioCourseToSellerCatalog/);
  assert.match(src, /publish_course/);
  assert.match(src, /seller_catalog/);
  assert.match(src, /issuer_kind/);
});

test("academy studio panel surfaces seller catalog sync notice", () => {
  const src = read("components/academy-studio/AcademyStudioPanel.tsx");
  assert.match(src, /seller_catalog/);
  assert.match(src, /sellerCatalog\.synced/);
  assert.match(src, /sellerCatalog\.syncPending/);
  assert.match(src, /audience:\s*"aipify_sellers"/);
});
