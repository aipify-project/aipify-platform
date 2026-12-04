import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildBillingReferenceLabels } from "./billing-labels";
import { buildBillingViewModel } from "./billing-view-model";

const ROOT = process.cwd();

function read(path: string): string {
  return readFileSync(join(ROOT, path), "utf8");
}

function run() {
  const page = read("app/app/account/subscription/page.tsx");
  const legacyBilling = read("app/app/settings/billing/page.tsx");
  assert.match(legacyBilling, /redirect/);
  const packagesPage = read("app/app/settings/billing/packages/page.tsx");
  assert.match(packagesPage, /redirect/);
  assert.match(packagesPage, /store/);
  assert.doesNotMatch(packagesPage, /checkout/);
  const workspace = read("components/app/settings/billing/SubscriptionWorkspace.tsx");
  const api = read("app/api/commercial-packages/billing/route.ts");
  const layout = read("lib/design/app-layout.ts");

  assert.match(page, /SubscriptionWorkspace/);
  assert.match(page, /buildBillingReferenceLabels/);
  assert.match(page, /buildBillingPresentationMaps/);
  assert.match(page, /portalStructure/);
  assert.doesNotMatch(page, /AipifyCompanionBriefingBanner/);
  assert.doesNotMatch(page, /Companion/);

  assert.match(workspace, /buildBillingViewModel/);
  assert.match(workspace, /\/api\/commercial-packages\/billing/);
  assert.match(workspace, /AppLayoutClasses/);
  assert.match(workspace, /SubscriptionTabNav/);
  assert.doesNotMatch(workspace, /max-w-4xl/);
  assert.doesNotMatch(workspace, /Users:/);
  assert.doesNotMatch(workspace, /Installations:/);
  assert.doesNotMatch(workspace, /Domains:/);
  assert.doesNotMatch(workspace, /positioning/);
  assert.doesNotMatch(workspace, /privacy_note/);
  assert.doesNotMatch(workspace, /sample|fixture|mockInvoice/i);
  assert.doesNotMatch(workspace, /payment-providers/);
  assert.match(workspace, /TrustLicenseCenterPanel|CommerceInvoicesPanel/);
  assert.match(workspace, /tab === "sites"|activeTab === "sites"/);
  assert.match(workspace, /activeTab === "payment"/);
  assert.doesNotMatch(workspace, /Partner portal for certified sellers|Partnerportal for sertifiserte/);

  assert.match(api, /getCustomerBillingCenter/);
  assert.match(layout, /1560/);

  const labels = buildBillingReferenceLabels((key) => {
    if (key.endsWith(".retry")) return "Prøv igjen";
    if (key.endsWith(".limits.users")) return "Brukere";
    if (key.endsWith(".title")) return "Fakturering og pakker";
    return key.split(".").pop() ?? key;
  });
  assert.equal(labels.retry, "Prøv igjen");
  assert.equal(labels.limits.users, "Brukere");
  assert.equal(labels.title, "Fakturering og pakker");

  const vm = buildBillingViewModel({
    has_customer: true,
    current_package: {
      package_key: "growth",
      package_name: "Aipify Growth",
      description: "Growth package",
      features: ["Installations"],
    },
    tenant_limits: { used_users: 2, max_users: 8 },
    billing_history: [{ plan_name: "Aipify Growth", status: "active" }],
  });
  assert.equal(vm.packageName, "Aipify Growth");
  assert.equal(vm.statusKey, "active");

  const locales = ["en", "no", "sv", "da", "pl", "uk"] as const;
  for (const locale of locales) {
    const settings = JSON.parse(read(`locales/${locale}/customer-app/settings.json`)) as {
      commercialPackages: { billing: Record<string, unknown> };
    };
    const billing = settings.commercialPackages.billing;
    assert.equal(typeof billing.title, "string");
    assert.equal(typeof billing.retry, "string");
    assert.equal(typeof billing.renewalDate, "string");
    assert.equal(typeof billing.lastUpdated, "string");
    assert.equal(typeof (billing.limits as { users: string }).users, "string");
    assert.notEqual(billing.retry, "Retry");
    assert.doesNotMatch(String(billing.title), /customerApp\./);
    const sections = billing.sections as { history?: string };
    assert.doesNotMatch(String(sections.history ?? ""), /Faktureringshistorikk|Billing history/);
    const portal = JSON.parse(read(`locales/${locale}/customer-app/portalStructure.json`)) as {
      portalStructure: {
        softwareCatalog: {
          featureLabels: Record<string, string>;
          packageCopy: Record<string, { description?: string }>;
        };
      };
    };
    const features = portal.portalStructure.softwareCatalog.featureLabels;
    assert.equal(typeof features.install_engine, "string");
    assert.doesNotMatch(features.install_engine, /^Install Engine$/);
    assert.doesNotMatch(
      String(portal.portalStructure.softwareCatalog.packageCopy.business?.description ?? ""),
      /Employee Knowledge Engine/
    );
  }

  console.log("billing-reference-route.test.ts: ok");
}

run();
