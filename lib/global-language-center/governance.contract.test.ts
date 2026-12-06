import assert from "node:assert/strict";
import { buildLanguageGovernanceReport } from "./governance-report";
import { scanLocaleCoverage } from "./coverage";
import {
  formatLocaleInteger,
  formatLocaleMonthlyPrice,
  GLOBAL_LOCALE_PRESENTATION_CONTRACT,
} from "./locale-presentation";
import { GLOBAL_LANGUAGE_GOVERNANCE_CONTRACT, LANGUAGE_SURFACE_REGISTRY } from "./surface-registry";
import { LANGUAGE_CENTER_TABS } from "./tabs";
import { formatPublicPlanPrice } from "@/lib/marketing/public-pricing";

assert.ok(LANGUAGE_CENTER_TABS.includes("governance"));
assert.equal(GLOBAL_LANGUAGE_GOVERNANCE_CONTRACT, "global_language_governance_v1_20261206");
assert.equal(GLOBAL_LOCALE_PRESENTATION_CONTRACT, "global_locale_presentation_v1_20261206");
assert.ok(LANGUAGE_SURFACE_REGISTRY.some((s) => s.id === "sales_partner"));

const coverage = scanLocaleCoverage({
  namespaces: ["marketing", "platform"],
});
const report = buildLanguageGovernanceReport({ coverage });
assert.equal(report.contractId, GLOBAL_LANGUAGE_GOVERNANCE_CONTRACT);
assert.ok(report.surfaces.length >= 6);
assert.equal(typeof report.totals.englishLeakHits, "number");
assert.equal(typeof report.totals.missingKeys, "number");

assert.match(
  formatLocaleMonthlyPrice({
    amount: 799,
    currency: "NOK",
    locale: "no",
    periodLabel: "måned",
  }),
  /799 kr \/ måned/,
);
assert.equal(
  formatLocaleMonthlyPrice({
    amount: 799,
    currency: "NOK",
    locale: "en",
    periodLabel: "month",
  }),
  "NOK 799 / month",
);
assert.doesNotMatch(formatLocaleInteger(10000, "no"), /,/);
assert.doesNotMatch(formatLocaleInteger(10000, "pl"), /,/);

assert.match(
  formatPublicPlanPrice(
    { type: "published", amount: 3990, currency: "NOK", period: "monthly" },
    "no",
    { custom: "Custom", perMonth: "måned" },
  ),
  /3\s?990 kr \/ måned/,
);

assert.doesNotMatch(
  formatPublicPlanPrice(
    { type: "published", amount: 14500, currency: "NOK", period: "monthly" },
    "pl",
    { custom: "Custom", perMonth: "miesięcznie" },
  ),
  /,/,
);

console.log("ok governance.contract.test.ts");
