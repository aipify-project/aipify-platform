import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  BILLING_COMMERCE_NAV,
  getBillingCommerceActiveNavId,
  getBillingCommerceNavByPlacement,
  getBillingCommercePrimaryNav,
} from "./config";
import {
  FINANCE_CENTER_TABS,
  getFinanceCenterActiveSecondaryId,
  getFinanceCenterActiveTabId,
} from "./finance-tabs";
import { CORE_LOCALES } from "@/lib/i18n/config";

const ROOT = process.cwd();
const FINANCE_LOCALES = [...CORE_LOCALES, "es"] as const;

test("Finance Center has exactly eight primary tabs", () => {
  assert.deepEqual(
    FINANCE_CENTER_TABS.map((t) => t.id),
    [
      "overview",
      "sales",
      "invoices",
      "payments",
      "subscriptions",
      "tax",
      "accounting",
      "settings",
    ],
  );
});

test("primary tab destinations are stable billing routes", () => {
  const expected: Record<string, string> = {
    overview: "/platform/billing",
    sales: "/platform/billing/sales",
    invoices: "/platform/billing/invoices",
    payments: "/platform/billing/payment-operations",
    subscriptions: "/platform/billing/subscriptions",
    tax: "/platform/billing/vat-engine",
    accounting: "/platform/billing/reports",
    settings: "/platform/billing/settings",
  };
  for (const tab of FINANCE_CENTER_TABS) {
    assert.equal(tab.href, expected[tab.id], tab.id);
  }
});

test("active tab resolution covers legacy deep links", () => {
  assert.equal(getFinanceCenterActiveTabId("/platform/billing"), "overview");
  assert.equal(getFinanceCenterActiveTabId("/platform/billing/sales"), "sales");
  assert.equal(getFinanceCenterActiveTabId("/platform/billing/licenses"), "sales");
  assert.equal(getFinanceCenterActiveTabId("/platform/billing/invoices"), "invoices");
  assert.equal(
    getFinanceCenterActiveTabId("/platform/billing/enterprise-invoices"),
    "invoices",
  );
  assert.equal(
    getFinanceCenterActiveTabId("/platform/billing/payment-operations"),
    "payments",
  );
  assert.equal(getFinanceCenterActiveTabId("/platform/billing/disputes"), "payments");
  assert.equal(
    getFinanceCenterActiveTabId("/platform/billing/subscription-operations"),
    "subscriptions",
  );
  assert.equal(getFinanceCenterActiveTabId("/platform/billing/tax-rules"), "tax");
  assert.equal(
    getFinanceCenterActiveTabId("/platform/billing/accounting-export"),
    "accounting",
  );
  assert.equal(getFinanceCenterActiveTabId("/platform/billing/settings"), "settings");
});

test("secondary active id prefers longest href match", () => {
  assert.equal(
    getFinanceCenterActiveSecondaryId("/platform/billing/payment-providers", "payments"),
    "paymentProviders",
  );
  assert.equal(
    getFinanceCenterActiveSecondaryId("/platform/billing/subscriptions", "subscriptions"),
    "subscriptionsAll",
  );
});

test("legacy primary finance sub-nav catalog still excludes sellers commissions", () => {
  const primary = getBillingCommercePrimaryNav().map((i) => i.id);
  assert.ok(primary.includes("invoices"));
  assert.ok(!primary.includes("commissions"));
  assert.equal(getBillingCommerceNavByPlacement("relatedSellers").length, 1);
  assert.ok(!BILLING_COMMERCE_NAV.some((item) => item.id === "commissions"));
  assert.notEqual(getBillingCommerceActiveNavId("/platform/billing/commissions"), "commissions");
});

test("billing layout uses Finance Center 8-tab shell", () => {
  const layout = readFileSync(join(ROOT, "app/platform/billing/layout.tsx"), "utf8");
  assert.match(layout, /PlatformPageFrame/);
  assert.match(layout, /FINANCE_CENTER_TABS/);
  assert.match(layout, /BillingCommerceSubNav/);
  assert.doesNotMatch(layout, /max-w-7xl|max-w-6xl|max-w-5xl/);
});

test("sub-nav uses green selected outline and purple icon wells", () => {
  const subNav = readFileSync(
    join(ROOT, "components/platform/billing/BillingCommerceSubNav.tsx"),
    "utf8",
  );
  assert.match(subNav, /border-emerald-500/);
  assert.match(subNav, /#F0EAFE|#7C3AED/);
  assert.match(subNav, /FINANCE_CENTER_TABS/);
  assert.doesNotMatch(subNav, /GROUP_CHIP_STYLES/);
});

test("overview drops navigation portal module grids", () => {
  const panel = readFileSync(
    join(ROOT, "components/platform/billing/BillingCommerceOverviewPanel.tsx"),
    "utf8",
  );
  assert.match(panel, /labels\.overview/);
  assert.match(panel, /labels\.subtitle/);
  assert.doesNotMatch(panel, /ModuleSection/);
  assert.doesNotMatch(panel, /getBillingCommercePrimaryNav/);
  assert.match(panel, /\/platform\/product\/business-packs/);
  assert.match(panel, /\/platform\/sellers\/attribution/);
});

test("settings page exists under billing", () => {
  const page = readFileSync(join(ROOT, "app/platform/billing/settings/page.tsx"), "utf8");
  assert.match(page, /settingsPage/);
  assert.match(page, /\/platform\/billing\/profiles/);
});

test("locale parity for Finance Center tabs and secondary labels", () => {
  for (const locale of FINANCE_LOCALES) {
    const data = JSON.parse(
      readFileSync(join(ROOT, `locales/${locale}/platform.json`), "utf8"),
    ) as {
      billingCommerceCenter?: {
        tabs?: Record<string, string>;
        secondary?: Record<string, string>;
        secondaryNavAria?: string;
        followUpTitle?: string;
        settingsPage?: Record<string, string>;
        nav?: Record<string, string>;
        modules?: Record<string, string>;
        moduleDescriptions?: Record<string, string>;
        subNavAria?: string;
      };
    };
    const bcc = data.billingCommerceCenter;
    assert.ok(bcc, `missing billingCommerceCenter for ${locale}`);
    assert.ok(bcc.subNavAria, `missing subNavAria for ${locale}`);
    assert.ok(bcc.secondaryNavAria, `missing secondaryNavAria for ${locale}`);
    assert.ok(bcc.followUpTitle, `missing followUpTitle for ${locale}`);
    for (const tab of FINANCE_CENTER_TABS) {
      assert.ok(bcc.tabs?.[tab.id], `missing tabs.${tab.id} for ${locale}`);
      for (const item of tab.secondary) {
        const fromSecondary = bcc.secondary?.[item.id];
        const fromNav = bcc.nav?.[item.id];
        assert.ok(
          fromSecondary || fromNav || item.labelKey.includes(".nav."),
          `missing secondary label ${item.id} for ${locale}`,
        );
        if (item.labelKey.includes(".secondary.")) {
          assert.ok(fromSecondary, `missing secondary.${item.id} for ${locale}`);
        }
      }
    }
    for (const key of [
      "title",
      "subtitle",
      "scopeNote",
      "paymentSettingsTitle",
      "paymentSettingsBody",
      "invoiceIdentityTitle",
      "invoiceIdentityBody",
      "accountingTitle",
      "accountingBody",
      "taxDisplayTitle",
      "taxDisplayBody",
    ] as const) {
      assert.ok(bcc.settingsPage?.[key], `missing settingsPage.${key} for ${locale}`);
    }
    for (const item of BILLING_COMMERCE_NAV) {
      assert.ok(bcc.nav?.[item.id], `missing nav.${item.id} for ${locale}`);
      assert.ok(bcc.modules?.[item.id], `missing modules.${item.id} for ${locale}`);
      assert.ok(
        bcc.moduleDescriptions?.[item.id],
        `missing moduleDescriptions.${item.id} for ${locale}`,
      );
    }
  }

  const no = JSON.parse(
    readFileSync(join(ROOT, "locales/no/platform.json"), "utf8"),
  ) as {
    billingCommerceCenter: {
      tabs: Record<string, string>;
      followUpTitle: string;
    };
  };
  assert.equal(no.billingCommerceCenter.tabs.overview, "Oversikt");
  assert.equal(no.billingCommerceCenter.tabs.sales, "Salg");
  assert.equal(no.billingCommerceCenter.tabs.invoices, "Fakturaer");
  assert.equal(no.billingCommerceCenter.tabs.payments, "Betalinger");
  assert.equal(no.billingCommerceCenter.tabs.subscriptions, "Abonnementer");
  assert.equal(no.billingCommerceCenter.tabs.tax, "MVA og avgifter");
  assert.equal(no.billingCommerceCenter.tabs.accounting, "Regnskap");
  assert.equal(no.billingCommerceCenter.tabs.settings, "Innstillinger");
  assert.equal(no.billingCommerceCenter.followUpTitle, "Krever oppfølging");
});

console.log("billing-commerce-finance-ia: all tests passed");
