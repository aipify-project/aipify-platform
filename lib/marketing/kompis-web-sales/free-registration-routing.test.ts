/**
 * Targeted free registration routing — Start free must never preselect Pro.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  kompisWebFreeRegistrationHref,
  kompisWebPlanStartHref,
  resolveKompisWebStartPlan,
} from "./plan-cta";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

{
  const free = kompisWebFreeRegistrationHref("/start");
  assert.equal(free, "/start?product=kompis_web&plan=free");
  assert.doesNotMatch(free, /plan=pro/);
  assert.match(free, /plan=free/);
}

{
  const withAttr = kompisWebFreeRegistrationHref(
    "/p/north-studio/kompis_web?channel=referral_link&lang=uk",
  );
  assert.match(withAttr, /plan=free/);
  assert.match(withAttr, /channel=referral_link/);
  assert.match(withAttr, /lang=uk/);
  assert.match(withAttr, /product=kompis_web/);
  assert.doesNotMatch(withAttr, /plan=pro/);
}

{
  assert.equal(kompisWebPlanStartHref("pro", "/start"), "/start?product=kompis_web&plan=pro");
  assert.equal(
    kompisWebPlanStartHref("standard", "/start?lang=no"),
    "/start?lang=no&product=kompis_web&plan=standard",
  );
}

{
  assert.equal(resolveKompisWebStartPlan("free", "pro"), "free");
  assert.equal(resolveKompisWebStartPlan("pro", "free"), "pro");
  assert.equal(resolveKompisWebStartPlan(null, "pro"), "pro");
  assert.equal(resolveKompisWebStartPlan(null, null), "free");
  assert.equal(resolveKompisWebStartPlan("bogus", null), "free");
}

{
  const sales = read("components/marketing/kompis-web-sales/KompisWebSalesPage.tsx");
  assert.match(sales, /kompisWebFreeRegistrationHref/);
  assert.match(sales, /writeKompisWebSelectedPlan\("free"\)/);
  assert.match(sales, /href=\{freePlanHref\}/);
  // Nav / hero / final promo / signup must not push bare registrationHref for free CTAs.
  assert.doesNotMatch(
    sales,
    /nav_start_free[\s\S]{0,80}href=\{registrationHref\}/,
  );
  assert.doesNotMatch(
    sales,
    /hero_start_free[\s\S]{0,80}href=\{registrationHref\}/,
  );
  assert.match(sales, /primaryHref=\{freePlanHref\}/);
  assert.match(sales, /router\.push\(freePlanHref\)/);
}

{
  const chrome = read("components/marketing/kompis-web-sales/KompisWebSalesChrome.tsx");
  assert.match(chrome, /kompisWebFreeRegistrationHref/);
  assert.doesNotMatch(
    chrome,
    /chrome_start_free[\s\S]{0,120}href=\{labels\.hrefs\.start\}/,
  );
}

{
  const start = read("components/marketing/kompis-web-sales/KompisWebStartPage.tsx");
  assert.match(start, /resolveKompisWebStartPlan/);
}

console.log("free-registration-routing.test.ts: ok");
