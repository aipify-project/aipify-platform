import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";
import { isCspOperationalSellerStatus } from "./partner-access";

const root = process.cwd();

function read(rel: string): string {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

test("pending seller statuses stay closed for operational seller APIs", () => {
  assert.equal(isCspOperationalSellerStatus("certification_required"), false);
  assert.equal(isCspOperationalSellerStatus("pending"), false);
  assert.equal(isCspOperationalSellerStatus("applied"), false);
  assert.equal(isCspOperationalSellerStatus("approved"), true);
  assert.equal(isCspOperationalSellerStatus("in_academy"), true);
  assert.equal(isCspOperationalSellerStatus("certified"), true);
});

test("operational seller material and sales-link APIs require program approval", () => {
  const helper = read("lib/certified-sales-partner/seller-operational-access.ts");
  assert.match(helper, /requireApprovedCspOperationalApiAccess/);
  assert.match(helper, /denyPendingCspOperationalAccess/);
  assert.match(helper, /error: "unauthorized"/);
  assert.match(helper, /error: "forbidden"/);
  assert.doesNotMatch(helper, /error: "Unauthorized"/);
  assert.doesNotMatch(helper, /error: "Forbidden"/);
  for (const route of [
    "app/api/certified-sales-partner/materials/route.ts",
    "app/api/certified-sales-partner/materials/favorites/route.ts",
    "app/api/certified-sales-partner/materials/download/route.ts",
    "app/api/certified-sales-partner/email/marketing-send/route.ts",
    "app/api/certified-sales-partner/products/presentation/route.ts",
    "app/api/certified-sales-partner/products/media/signed-url/route.ts",
  ]) {
    assert.match(read(route), /requireApprovedCspOperationalApiAccess/, route);
  }
  assert.match(
    read("app/api/certified-sales-partner/links/route.ts"),
    /requireApprovedCspOperationalSessionAccess/,
  );
  assert.match(
    read("app/api/app/sales-partner/materials/route.ts"),
    /denyPendingCspOperationalAccess/,
  );
  assert.match(
    read("app/api/app/sales-partner/materials/route.ts"),
    /membershipOnly/,
  );
  assert.match(
    read("app/api/academy-studio/overview/route.ts"),
    /has_access/,
  );
});
