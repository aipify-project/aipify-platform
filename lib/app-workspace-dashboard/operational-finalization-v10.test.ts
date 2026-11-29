import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ticketStatusVisual } from "./ticket-summary";
import { canShowExtraWebsitePurchaseCta } from "@/lib/kompis-multi-website";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

assert.equal(ticketStatusVisual("resolved").tone, "emerald");
assert.equal(ticketStatusVisual("waiting_for_customer").tone, "amber");
assert.equal(ticketStatusVisual("open").tone, "sky");
assert.equal(ticketStatusVisual("closed").tone, "rose");

assert.match(read("components/app/design/AppWorkspaceHero.tsx"), /StatusGlyph/);
assert.doesNotMatch(read("components/app/design/AppWorkspaceHero.tsx"), /size-1\.5 rounded-full bg-current/);
assert.match(read("components/app/design/AppIconActionCard.tsx"), /StatusGlyph/);
assert.doesNotMatch(read("components/app/design/AppIconActionCard.tsx"), /function StatusDot/);
assert.match(read("components/auth/RegistrationWizard.tsx"), /PasswordMatchHint/);
assert.match(read("components/auth/RegistrationWizard.tsx"), /passwordsConfirmReady/);
assert.match(read("components/auth/ResetPasswordForm.tsx"), /PasswordMatchHint/);
assert.match(read("components/app/settings/billing/AddExtraWebsitesCard.tsx"), /type="url"/);
assert.match(read("components/app/settings/billing/AddExtraWebsitesCard.tsx"), /validateExtraWebsiteUrl/);
assert.match(read("components/app/website-kompis/WebsiteKompisFaqAdminPanel.tsx"), /data-kompis-site-picker/);
assert.equal(
  canShowExtraWebsitePurchaseCta({ agent1PurchaseAllowed: false, quoteReady: false }),
  false
);
assert.match(
  read("components/app/app-portal/InstallationWizard.tsx"),
  /border-emerald-500/
);
assert.match(
  read("components/app/app-portal/InstallationWizard.tsx"),
  /supportModeDescription/
);

for (const locale of ["en", "no", "sv", "da", "pl", "uk", "es"]) {
  const auth = JSON.parse(read(`locales/${locale}/auth.json`));
  assert.ok(auth.wizard.passwordStrength.match, locale);
  assert.ok(auth.wizard.passwordStrength.mismatch, locale);
  const portal = JSON.parse(read(`locales/${locale}/customer-app/portalStructure.json`));
  const desc = portal.portalStructure.integrations.installationWizard.supportModeDescriptions;
  assert.ok(desc.selfService, locale);
  assert.ok(desc.customerItManaged, locale);
  const settings = JSON.parse(read(`locales/${locale}/customer-app/settings.json`));
  assert.ok(settings.commercialPackages.portfolio.extraWebsitesAddLine, locale);
}

console.log("operational-finalization-v10.test.ts: OK");
