/**
 * Public free-flow + commercial UI polish — targeted contract checks.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

{
  const css = read("components/marketing/kompis-web-sales/kompis-web-sales.css");
  assert.match(css, /min-height:\s*100dvh/);
  assert.match(css, /body:has\(\.kompis-web-sales\)/);
  assert.match(css, /\.kompis-web-sales-field select\s*\{[\s\S]*appearance:\s*none/);
  assert.match(css, /--sales-control-height:\s*48px/);
}

{
  const form = read("components/marketing/growth-partners/GrowthPartnerApplicationForm.tsx");
  assert.match(form, /SELECT_CLASS/);
  assert.match(form, /signedOutHint/);
  assert.match(form, /signedInEmail \?/);
  assert.doesNotMatch(form, /Growth Partner application/);
}

{
  const gp = read("app/(kompis-sales)/growth-partners/page.tsx");
  // Seller page owns final band via GrowthPartnerFinalCta → shared FinalPromo (no chrome stack).
  assert.match(gp, /showFinalPromo=\{false\}/);
  const gpFinal = read("components/marketing/growth-partners/GrowthPartnerFinalCta.tsx");
  assert.match(gpFinal, /KompisWebSalesFinalPromo/);
  const legal = read("components/marketing/kompis-web-sales/KompisWebLegalShell.tsx");
  assert.match(legal, /showFinalPromo=\{false\}/);
  const contact = read("app/(kompis-sales)/contact/support/page.tsx");
  assert.match(contact, /showFinalPromo=\{false\}/);
  const start = read("components/marketing/kompis-web-sales/KompisWebStartPage.tsx");
  assert.match(start, /KompisWebSalesFinalPromo/);
  assert.match(start, /kompisWebFreeRegistrationHref/);
}

{
  const checkout = read("components/shared/unified-checkout/UnifiedCheckoutPanel.tsx");
  assert.match(checkout, /h-12/);
  assert.match(checkout, /#E7E8F7/);
  assert.doesNotMatch(checkout, /bg-\[#F8F7F5\]/);
}

{
  const en = JSON.parse(read("locales/en/marketing.json"));
  const hint = en.growthPartnersPageRedesign.form.signedInHint as string;
  assert.match(hint, /Welcome back/);
  assert.match(hint, /application/);
  assert.doesNotMatch(hint, /Growth Partner/);
  assert.match(en.growthPartnersPageRedesign.form.signedOutHint, /Already have an Aipify account/);
}

console.log("public-free-flow-ui-polish.test.ts: ok");
