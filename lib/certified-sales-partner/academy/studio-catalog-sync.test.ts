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
  assert.match(src, /surface === "app"/);
});

test("academy studio panel surfaces seller catalog sync notice", () => {
  const src = read("components/academy-studio/AcademyStudioPanel.tsx");
  const workspace = read("components/academy-studio/AcademyStudioCourseWorkspace.tsx");
  assert.match(src, /seller_catalog/);
  assert.match(src, /sellerCatalog\.synced/);
  assert.match(src, /sellerCatalog\.syncPending/);
  assert.match(workspace, /"aipify_sellers"/);
  assert.match(workspace, /"company_sellers"/);
  assert.match(src, /"growth_partners"/);
  assert.match(src, /canPublish/);
  assert.match(src, /isCompanyPublisher/);
});

test("APP company Academy Studio page uses surface app", () => {
  const page = read("app/app/academy/studio/page.tsx");
  assert.match(page, /surface="app"/);
  assert.match(page, /customerApp\.academyStudio/);
  assert.match(page, /AppLayoutClasses/);
});

test("publisher roles SQL candidate expands write gate beyond super_admin", () => {
  const sql = read("supabase/candidates/20261218120000_academy_studio_publisher_roles_v1.sql");
  assert.match(sql, /_ast284_require_studio_write/);
  assert.match(sql, /p_surface = 'app'/);
  assert.match(sql, /export_fiverr_package/);
  assert.match(sql, /_ast284_require_super_admin/);
  assert.match(sql, /csp_issuer_organization_id/);
});
