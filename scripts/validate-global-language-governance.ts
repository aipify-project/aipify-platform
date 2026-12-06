#!/usr/bin/env npx tsx
/**
 * Global Language Center governance gate.
 * Fails when monitored customer-facing commercial surfaces still contain English leftovers.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import { CORE_LOCALES } from "../lib/i18n/config";
import { scanEnglishLeaks } from "../lib/global-language-center/english-leak-scan";
import { LANGUAGE_SURFACE_REGISTRY } from "../lib/global-language-center/surface-registry";
import { formatLocaleInteger, formatLocaleMonthlyPrice } from "../lib/global-language-center/locale-presentation";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const localesRoot = path.join(root, "locales");

const commercialSurfaces = LANGUAGE_SURFACE_REGISTRY.filter(
  (surface) =>
    surface.customerFacing &&
    (surface.id === "public_pricing" ||
      surface.id === "sales_partner" ||
      surface.id === "kompis_web" ||
      surface.id === "public_marketing"),
);

const leakScan = scanEnglishLeaks({
  localesRoot,
  locales: CORE_LOCALES,
  surfaces: commercialSurfaces,
});

console.log("=== Global Language Center governance ===\n");
console.log(`Commercial English leftovers (core locales): ${leakScan.hitCount}`);
for (const hit of leakScan.hits.slice(0, 30)) {
  console.log(`- ${hit.localeId} · ${hit.surfaceId} · ${hit.namespace}.${hit.path}`);
  console.log(`  ${hit.sample}`);
}

const noPrice = formatLocaleMonthlyPrice({
  amount: 3990,
  currency: "NOK",
  locale: "no",
  periodLabel: "måned",
});
const enPrice = formatLocaleMonthlyPrice({
  amount: 799,
  currency: "NOK",
  locale: "en",
  periodLabel: "month",
});
const plAmount = formatLocaleInteger(10000, "pl");

console.log("\nLocale presentation samples:");
console.log(`  no: ${noPrice}`);
console.log(`  en: ${enPrice}`);
console.log(`  pl integer 10000: ${plAmount}`);

const presentationOk =
  /3\s?990 kr \/ måned/.test(noPrice) &&
  enPrice === "NOK 799 / month" &&
  !/,/.test(plAmount);

if (!presentationOk) {
  console.error("\nLocale presentation contract failed.");
  process.exit(1);
}

if (leakScan.hitCount > 0) {
  console.error("\nGlobal language governance check failed: English leftovers remain.");
  process.exit(1);
}

console.log("\n✓ Global language governance commercial surfaces are clean for core locales.");
