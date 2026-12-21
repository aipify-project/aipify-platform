import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

function walk(dir: string): string[] {
  const abs = join(root, dir);
  const out: string[] = [];
  for (const entry of readdirSync(abs, { withFileTypes: true })) {
    const rel = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(rel));
    else if (entry.name === "route.ts") out.push(rel);
  }
  return out;
}

const routes = [...walk("app/api/partner"), ...walk("app/api/partners")];
assert.ok(routes.length > 20);

for (const rel of routes) {
  const source = read(rel);
  assert.doesNotMatch(source, /error:\s*error\.message/);
  assert.doesNotMatch(source, /error:\s*message/);
  assert.doesNotMatch(source, /Failed to /);
  assert.doesNotMatch(source, /Settlement ID and approval statement required/);
  if (
    !rel.startsWith("app/api/partner/academy/") &&
    !rel.startsWith("app/api/partner/materials/") &&
    !rel.startsWith("app/api/partner/communications/")
  ) {
    assert.doesNotMatch(source, /Unauthorized/);
    if (source.includes("status: 401")) {
      assert.match(source, /unauthorized/);
    }
  }
}

assert.doesNotMatch(
  read("app/api/app/sales-partner/products/route.ts"),
  /Create product opens when tenant product writing/,
);
assert.doesNotMatch(
  read("app/api/certified-sales-partner/academy/certificate/route.ts"),
  /error:\s*message/,
);
assert.match(
  read("app/api/certified-sales-partner/academy/certificate/route.ts"),
  /certificate_blocked/,
);

const settlements = read("components/partner-portal/PartnerSettlementsPanel.tsx");
const portal = read("components/partner-portal/PartnerPortalPanel.tsx");
const academy = read("components/partner-portal/PartnerAcademyPanel.tsx");
assert.doesNotMatch(settlements, /err\.error/);
assert.doesNotMatch(settlements, /json\.message/);
assert.doesNotMatch(portal, /err\.error/);
assert.doesNotMatch(academy, /err\.error/);
assert.match(settlements, /labels\.actionFailed/);
assert.match(portal, /labels\.actionFailed/);
assert.match(academy, /labels\.actionFailed/);

console.log("sanitised-partner-api-errors.contract.test.ts: ok");
