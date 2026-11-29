/**
 * Kompis Bedrift Enterprise Complete Master V1 — local contract fixtures.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import {
  resolveWebsiteKompisAppearanceWriterGate,
  WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE,
  WEBSITE_KOMPIS_APPEARANCE_SQL_CANDIDATE,
} from "@/lib/website-kompis-appearance/activation-gate";
import { WEBSITE_KOMPIS_SITE_PROVISION_LIVE } from "@/lib/website-kompis-connection/provision-gate";
import { APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE } from "@/lib/app/live-presence-producer-gate";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { APP_CONTENT_MAX_WIDTH_PX } from "@/lib/design/app-layout";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

assert.equal(APP_CONTENT_MAX_WIDTH_PX, 1560);
assert.equal(WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE, false);
assert.equal(WEBSITE_KOMPIS_SITE_PROVISION_LIVE, false);
assert.equal(APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE, false);
assert.equal(WEBSITE_KOMPIS_APPEARANCE_SQL_CANDIDATE.productionWriterBlockedUntilOwnerYes, false);

assert.equal(
  resolveWebsiteKompisAppearanceWriterGate({
    VERCEL_ENV: "production",
    AIPIFY_CORE_ENV: "production",
    WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION: "production",
  }).reason,
  "production_live",
);

const layout = read("app/app/kompis-bedrift/layout.tsx");
assert.match(layout, /KompisBedriftSubnav/);
assert.match(layout, /buildKompisBedriftSubnavLabels/);

const dash = read("app/app/kompis-bedrift/page.tsx");
assert.match(dash, /loadBedriftCapacityRead/);
assert.match(dash, /capacityUnavailable|capacityLine|capacityUnknown/);
assert.match(dash, /loadSubscriptionProductReads/);

assert.equal(FOUNDATION_NAV_BINDINGS.kompisBedriftEmployees, "/app/kompis-bedrift/employees");
assert.equal(FOUNDATION_NAV_BINDINGS.kompisBedriftDocuments, "/app/kompis-bedrift/documents");

const snap = read(
  "docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_v1.sql",
);
assert.match(snap, /APPLY_BLOCKED_UNTIL_OWNER_YES/);
assert.match(snap, /publish_website_kompis_appearance_settings/);
assert.match(snap, /get_public_website_kompis_appearance_published/);
assert.equal(
  createHash("sha256").update(snap).digest("hex"),
  "9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a",
);

for (const locale of ["en", "no", "sv", "da", "pl", "uk", "es"] as const) {
  const portal = JSON.parse(read(`locales/${locale}/customer-app/portalStructure.json`)) as {
    portalStructure: { productHubs: { bedrift: Record<string, string> } };
  };
  assert.ok(portal.portalStructure.productHubs.bedrift.subnavAria);
  assert.ok(portal.portalStructure.productHubs.bedrift.capacityUnavailable);
  assert.ok(portal.portalStructure.productHubs.bedrift.capacityLine);
}

const employees = read("app/app/kompis-bedrift/employees/page.tsx");
assert.match(employees, /renderAppPortalTeamPage/);
const documents = read("app/app/kompis-bedrift/documents/page.tsx");
assert.match(documents, /DocumentManagementPanel/);
const knowledge = read("app/app/kompis-bedrift/knowledge/page.tsx");
assert.match(knowledge, /employee-knowledge/);
assert.doesNotMatch(knowledge, /public-companion-ask/);

console.log("kompis-bedrift-enterprise-complete-v1.test.ts: ok");
