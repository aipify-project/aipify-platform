import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  WEBSITE_KOMPIS_APPEARANCE_PUBLISHED_SQL,
  WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE,
  publishAppearanceFailClosed,
  projectPublishedAppearanceFromRpc,
} from "./published-snapshot";

assert.equal(WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE, false);
assert.equal(WEBSITE_KOMPIS_APPEARANCE_PUBLISHED_SQL.applyBlockedUntilOwnerYes, true);
assert.deepEqual(publishAppearanceFailClosed(), {
  ok: false,
  reason: "not_activated",
  saved: false,
});

const schema = readFileSync(
  join(process.cwd(), WEBSITE_KOMPIS_APPEARANCE_PUBLISHED_SQL.path),
  "utf8",
);
assert.equal(
  createHash("sha256").update(schema).digest("hex"),
  WEBSITE_KOMPIS_APPEARANCE_PUBLISHED_SQL.sha256,
);
const grants = readFileSync(
  join(process.cwd(), WEBSITE_KOMPIS_APPEARANCE_PUBLISHED_SQL.grantsPath),
  "utf8",
);
assert.equal(
  createHash("sha256").update(grants).digest("hex"),
  WEBSITE_KOMPIS_APPEARANCE_PUBLISHED_SQL.grantsSha256,
);

const published = projectPublishedAppearanceFromRpc({
  ok: true,
  exists: true,
  accent_token: "soft_indigo",
  welcome_message: "Hei",
  show_branding: false,
  organization_id: "should-not-leak",
});
assert.equal(published.kind, "published");
if (published.kind === "published") {
  assert.equal(published.dto.accentToken, "soft_indigo");
  assert.equal("organization_id" in published.dto, false);
}

const denied = projectPublishedAppearanceFromRpc({
  ok: false,
  error: "domain_not_bound",
});
assert.equal(denied.kind, "unavailable");
if (denied.kind === "unavailable") {
  assert.equal(denied.reason, "domain_not_bound");
}

console.log("published-snapshot.test.ts: ok");
