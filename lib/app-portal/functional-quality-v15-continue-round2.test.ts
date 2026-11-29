import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
function read(rel: string): string {
  return readFileSync(join(ROOT, rel), "utf8");
}

const settingsPanel = read("components/app/settings/CustomerSettingsCenterPanel.tsx");
assert.match(settingsPanel, /secondaryLinks/);
assert.match(settingsPanel, /category\.links\.slice\(1\)/);
assert.match(settingsPanel, /await load\(\)/);
assert.match(settingsPanel, /timezoneError/);

const billing = read("components/app/settings/billing/SubscriptionWorkspace.tsx");
assert.match(
  billing,
  /manageSitesHref:\s*"\/app\/website-kompis\/connection\?section=domains"/,
);

const es = JSON.parse(read("locales/es/customer-app/settings.json")) as {
  settings: {
    operativeTitle: string;
    operativeCategories: {
      companyProfile: { title: string; links: { profile: { label: string } } };
      accountSecurity: { title: string };
      billingSubscription: { links: { billing: { label: string } } };
      integrations: { title: string };
      developerAccess: { links: { developer: { label: string } } };
    };
  };
};
assert.equal(es.settings.operativeTitle, "Ajustes");
assert.equal(es.settings.operativeCategories.companyProfile.title, "Perfil");
assert.equal(es.settings.operativeCategories.accountSecurity.title, "Seguridad");
assert.equal(
  es.settings.operativeCategories.companyProfile.links.profile.label,
  "Perfil e información de la empresa",
);
assert.equal(
  es.settings.operativeCategories.billingSubscription.links.billing.label,
  "Suscripción y facturación",
);
assert.equal(es.settings.operativeCategories.integrations.title, "Integraciones");
assert.equal(
  es.settings.operativeCategories.developerAccess.links.developer.label,
  "Ajustes de desarrollador",
);
assert.notEqual(es.settings.operativeCategories.companyProfile.title, "Profile");
assert.notEqual(
  es.settings.operativeCategories.companyProfile.links.profile.label,
  "Profile and company information",
);

console.log("functional-quality-v15-continue-round2.test.ts: ok");
