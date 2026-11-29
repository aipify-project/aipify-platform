import assert from "node:assert/strict";
import {
  assertGlobalCommunicationNotSending,
  listActiveDraftLegacyTemplates,
  listLegacyMapOnlyTemplates,
  mapLegacyKompisTemplate,
} from "./global-center-contract";
import { WEBSITE_KOMPIS_COMMUNICATION_TEMPLATES } from "@/lib/website-kompis-plans";

const grace = WEBSITE_KOMPIS_COMMUNICATION_TEMPLATES.find((t) => t.id === "payment_grace_3_days");
assert.ok(grace);
assert.equal(mapLegacyKompisTemplate(grace).visibility, "legacy_map_only");

const invoice = WEBSITE_KOMPIS_COMMUNICATION_TEMPLATES.find((t) => t.id === "invoice_paid");
assert.ok(invoice);
assert.equal(mapLegacyKompisTemplate(invoice).visibility, "stripe_owned");

const active = listActiveDraftLegacyTemplates();
assert.ok(active.every((t) => t.id !== "payment_grace_3_days"));
assert.ok(active.every((t) => t.id !== "invoice_paid"));
assert.ok(listLegacyMapOnlyTemplates().some((t) => t.id === "payment_grace_3_days"));

assert.doesNotThrow(() => assertGlobalCommunicationNotSending());

console.log("global-center-contract.test.ts: ok");
