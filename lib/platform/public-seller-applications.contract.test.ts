import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const ROOT = process.cwd();
const LOCALES = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;

test("platform sellers overview loads public seller applications", () => {
  const page = readFileSync(join(ROOT, "lib/platform/sellers-action-page.tsx"), "utf8");
  const panel = readFileSync(join(ROOT, "components/platform/sellers/CertifiedSellersLivePanel.tsx"), "utf8");
  const api = readFileSync(join(ROOT, "app/api/platform/sellers/public-applications/route.ts"), "utf8");
  const ui = readFileSync(join(ROOT, "components/platform/sellers/PublicSellerApplicationsPanel.tsx"), "utf8");
  assert.match(page, /buildPublicSellerApplicationsLabels/);
  assert.match(panel, /PublicSellerApplicationsPanel/);
  assert.match(ui, /\/api\/platform\/sellers\/public-applications/);
  assert.match(api, /list_platform_public_seller_applications/);
  assert.doesNotMatch(ui, /partner_status.*=.*approved/);
});

test("public seller application labels exist in every active platform locale", () => {
  for (const locale of LOCALES) {
    const raw = JSON.parse(readFileSync(join(ROOT, "locales", locale, "platform.json"), "utf8")) as {
      sellers?: { publicApplications?: Record<string, unknown> };
    };
    const block = raw.sellers?.publicApplications;
    assert.ok(block, `missing publicApplications in ${locale}`);
    for (const key of ["title", "subtitle", "emptyTitle", "emptyBody", "emptyAction", "colReference"]) {
      assert.equal(typeof block[key], "string", `${locale} missing ${key}`);
      assert.ok(String(block[key]).trim(), `${locale} empty ${key}`);
    }
  }
});
