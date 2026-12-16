import assert from "node:assert/strict";
import { localizeCapacityLabel } from "./capacity-label-i18n";

assert.equal(localizeCapacityLabel("1 website", "no", "kompis_web"), "1 nettsted");
assert.equal(localizeCapacityLabel("3 websites", "no", "kompis_web"), "3 nettsteder");
assert.equal(localizeCapacityLabel("5 assets", "no", "aipify_rental"), "5 utleieobjekter");
assert.equal(
  localizeCapacityLabel("1-5 objects", "no", "aipify_booking"),
  "1–5 bookbare objekter",
);
assert.equal(localizeCapacityLabel("10 sellers", "no", "sales_partner"), "10 selgere");
assert.equal(localizeCapacityLabel("25 GB", "no", "aipify_storage"), "25 GB");
assert.equal(localizeCapacityLabel("1 website", "en", "kompis_web"), "1 website");

console.log("capacity-label-i18n.test.ts: ok");
