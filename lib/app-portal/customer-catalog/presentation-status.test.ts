import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { catalogProductStatus } from "./presentation";
import { buildCustomerCatalogLabels } from "./labels";
import { createTranslator } from "@/lib/i18n/translate";

const root = process.cwd();
const en = JSON.parse(
  readFileSync(join(root, "locales/en/customer-app/customerCatalog.json"), "utf8"),
);
const no = JSON.parse(
  readFileSync(join(root, "locales/no/customer-app/customerCatalog.json"), "utf8"),
);

const labelsEn = buildCustomerCatalogLabels(createTranslator({ customerApp: en }));
const labelsNo = buildCustomerCatalogLabels(createTranslator({ customerApp: no }));

{
  const closed = catalogProductStatus(
    { state: "not_licensed", lifetime: false, checkoutEnabled: false },
    labelsEn,
  );
  assert.equal(closed.label, "Not open for purchase yet");
  assert.equal(closed.tone, "coming_later");
  assert.equal(closed.status, "status.inactive");
  assert.notEqual(closed.label, "Available");
}

{
  const available = catalogProductStatus(
    { state: "not_licensed", lifetime: false, checkoutEnabled: true },
    labelsEn,
  );
  assert.equal(available.label, "Available");
  assert.equal(available.tone, "available");
  assert.equal(available.status, "status.success");
}

{
  const active = catalogProductStatus(
    { state: "active", lifetime: false, checkoutEnabled: false },
    labelsNo,
  );
  assert.equal(active.label, "Aktiv lisens");
  assert.equal(active.tone, "active");
}

{
  const paused = catalogProductStatus(
    { state: "active", lifetime: false, checkoutEnabled: false },
    labelsEn,
    { licenseStatus: "paused" },
  );
  assert.equal(paused.tone, "paused");
  assert.equal(paused.label, "Paused license");
}

{
  const unknown = catalogProductStatus(
    { state: "unknown", lifetime: false, checkoutEnabled: false },
    labelsEn,
  );
  assert.equal(unknown.tone, "unknown");
  assert.notEqual(unknown.label, "Available");
}

for (const loc of ["en", "no", "sv", "da", "pl", "uk", "es"]) {
  const dict = JSON.parse(
    readFileSync(join(root, `locales/${loc}/customer-app/customerCatalog.json`), "utf8"),
  ).customerCatalog;
  assert.ok(dict.stateAvailable, `${loc} stateAvailable`);
  assert.ok(dict.stateActive, `${loc} stateActive`);
  assert.ok(dict.statePaused, `${loc} statePaused`);
  assert.ok(dict.stateExpired, `${loc} stateExpired`);
}

assert.equal(no.customerCatalog.stateAvailable, "Tilgjengelig");
assert.equal(en.customerCatalog.stateActive, "Active license");

const badge = readFileSync(
  join(root, "components/app/catalog/CatalogAvailabilityBadge.tsx"),
  "utf8",
);
assert.match(badge, /#E8F7EE/);
assert.match(badge, /#278052/);

const quotaRead = readFileSync(
  join(root, "lib/website-kompis-plans/license-quota-read.ts"),
  "utf8",
);
assert.match(quotaRead, /organization_id/);
assert.match(quotaRead, /customer_id \?\? context\.organization_id/);

const card = readFileSync(
  join(root, "components/app/catalog/AppProductStoreCard.tsx"),
  "utf8",
);
assert.match(card, /CatalogAvailabilityBadge/);
assert.match(card, /One primary CTA/);

const plans = readFileSync(
  join(root, "components/app/catalog/ProductStorePlans.tsx"),
  "utf8",
);
assert.match(plans, /selected && !product\.checkoutEnabled/);
assert.match(plans, /labels\.purchaseClosed/);

console.log("presentation-status.test.ts: ok");
