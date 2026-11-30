import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildDashboardConnectionStatusModel } from "./dashboard-status-presentation";
import { buildConnectionStatusSummary } from "./status-model";
import type { WebsiteKompisConnectionLabels } from "./labels";
import type { WebsiteKompisPlanLabels } from "@/lib/website-kompis-plans/labels";

const connectionLabels = {
  title: "Connection",
  aggregate: {
    active: "Active",
    pending: "Pending",
    action_required: "Action required",
    error: "Error",
    suspended: "Suspended",
    unconfigured: "Not configured",
  },
  licenseProduct: "Buddy Web product",
  licenseProductOn: "Enabled for this account",
  licenseProductOff: "Not enabled",
  licenseProductUnknown: "Status unknown",
  licensePlan: "Plan reference",
  licenseStatus: "License status",
  licenseStatusValue: {
    active: "Active",
    paused: "Paused",
    suspended: "Suspended",
    cancelled: "Cancelled",
    expired: "Expired",
    unknown: "Not available yet",
  },
  capacityTotal: "Licensed slots",
  domainsTitle: "Domains",
} as unknown as WebsiteKompisConnectionLabels;

const planLabels = {
  assignment: {
    planLabel: "Plan",
    remainingLabel: "Answers remaining",
    periodLabel: "Usage period",
    periodLifetime: "Lifetime total, UTC",
    noModuleTitle: "Buddy Web is not active",
    unknownPlanTitle: "No Buddy Web plan is assigned",
    unavailableTitle: "Quota status unavailable",
  },
  plans: {
    free: { name: "Free" },
    standard: { name: "Standard" },
    pro: { name: "Pro" },
  },
} as unknown as WebsiteKompisPlanLabels;

const ownedSummary = buildConnectionStatusSummary({
  orgContextState: "ready",
  planName: "Business Lifetime",
  licenseStatus: "lifetime",
  productEnabled: true,
  canManage: true,
  domainCenterLoaded: true,
  accessDenied: false,
  domains: [
    {
      domainId: "d1",
      domain: "customer.example",
      isPrimary: true,
      domainStatus: "active",
      verificationStatus: "verified",
      licenseStatus: "active",
      hasCustomerBinding: true,
      bindingVerified: true,
      hasInstallId: true,
      installIdMasked: "abcd…wxyz",
    },
  ],
  pendingDomainCount: 0,
  capacity: {
    kind: "known",
    total: 3,
    used: 1,
    available: 2,
    included: 1,
    purchasedAdditional: 2,
    status: "ok",
  },
});

const ownedUnknownPlan = buildDashboardConnectionStatusModel({
  summary: ownedSummary,
  quotaRead: { kind: "unknown_plan" },
  connectionLabels,
  planLabels,
  domainCountLabel: "1 domain",
  billingModelLabels: {
    label: "Billing model",
    monthly: "Monthly",
    annual: "Annual (12 months)",
    lifetime: "Lifetime",
  },
  answerPlanOwnedPending:
    "Buddy Web is active for this workspace. A detailed answer-plan meter is not available yet.",
});

assert.equal(ownedUnknownPlan.productOwned, true);
assert.equal(ownedUnknownPlan.aggregateActive, true);
assert.ok(ownedUnknownPlan.facts.some((f) => f.id === "workspace_plan" && f.value === "Business Lifetime"));
assert.ok(ownedUnknownPlan.facts.some((f) => f.id === "license" && f.tone === "positive"));
assert.ok(ownedUnknownPlan.facts.some((f) => f.id === "billing_model" && f.value === "Lifetime"));
assert.ok(ownedUnknownPlan.facts.some((f) => f.id === "capacity" && f.value === "1 / 3"));
assert.equal(
  ownedUnknownPlan.facts.some((f) => f.value === "No Buddy Web plan is assigned"),
  false,
  "owned product must not surface unknownPlanTitle in Tilkoblingsstatus",
);
assert.ok(ownedUnknownPlan.answerPlanNote?.includes("active"));

const knownPlan = buildDashboardConnectionStatusModel({
  summary: ownedSummary,
  quotaRead: {
    kind: "known_plan",
    plan: "standard",
    allowance: 2500,
    finalized: 10,
    reserved: 0,
    remaining: 2490,
    periodKey: "2026-11",
    acceptsNewAnswers: true,
  },
  connectionLabels,
  planLabels,
  domainCountLabel: "1 domain",
  billingModelLabels: {
    label: "Billing model",
    monthly: "Monthly",
    annual: "Annual (12 months)",
    lifetime: "Lifetime",
  },
  answerPlanOwnedPending: "pending",
});

assert.equal(knownPlan.answerPlanNote, null);
assert.ok(knownPlan.facts.some((f) => f.id === "answer_plan" && f.value === "Standard"));
assert.ok(knownPlan.facts.some((f) => f.id === "answers_remaining" && f.value === "2490"));

const pageSrc = readFileSync(
  join(process.cwd(), "app/app/website-kompis/page.tsx"),
  "utf8",
);
assert.match(pageSrc, /buildDashboardConnectionStatusModel/);
assert.equal(pageSrc.includes("unknownPlanTitle"), false);

console.log("dashboard-status-presentation.test.ts: ok");
