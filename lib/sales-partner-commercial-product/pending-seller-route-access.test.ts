import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  isPendingSellerSupportPath,
  pendingSellerOperationalRouteLocked,
  publicSellerAwaitingProgramDecision,
  sellerApplicationDisplayStatusLabel,
  sellerApplicationVisibleStatusKey,
} from "./pending-seller-route-access";

const pending = {
  partnerStatus: "certification_required",
  organizationId: "org-1",
  customerStatus: "active",
  customerMarkedRemoved: false,
};

assert.equal(sellerApplicationVisibleStatusKey("certification_required"), "pending");
assert.equal(sellerApplicationVisibleStatusKey("registered"), "pending");
assert.equal(sellerApplicationVisibleStatusKey("needs_information"), "needs_information");
assert.equal(sellerApplicationVisibleStatusKey("approved"), "approved");
assert.equal(publicSellerAwaitingProgramDecision(pending), true);
assert.equal(publicSellerAwaitingProgramDecision({ ...pending, partnerStatus: "approved" }), false);
assert.equal(publicSellerAwaitingProgramDecision({ ...pending, partnerStatus: "in_academy" }), false);
assert.equal(publicSellerAwaitingProgramDecision({ ...pending, partnerStatus: "rejected" }), false);
assert.equal(pendingSellerOperationalRouteLocked("/app/sales-partner/academy", pending), true);
assert.equal(isPendingSellerSupportPath("/app/sales-partner"), true);
assert.equal(isPendingSellerSupportPath("/app/sales-partner/help/contact"), true);
assert.equal(isPendingSellerSupportPath("/app/sales-partner/messages"), true);
assert.equal(isPendingSellerSupportPath("/app/sales-partner/links"), false);
assert.equal(pendingSellerOperationalRouteLocked("/app/sales-partner/links", pending), true);
assert.equal(pendingSellerOperationalRouteLocked("/app/sales-partner", pending), false);
assert.equal(
  pendingSellerOperationalRouteLocked("/app/sales-partner/academy", { ...pending, partnerStatus: "approved" }),
  false,
);
assert.equal(
  pendingSellerOperationalRouteLocked("/app/sales-partner/academy", { ...pending, partnerStatus: "in_academy" }),
  false,
);

const pendingStatusByLocale = {
  en: "Application under review",
  no: "Under behandling",
  sv: "Under behandling",
  da: "Under behandling",
  es: "En revisión",
  pl: "W trakcie rozpatrywania",
  uk: "На розгляді",
} as const;

for (const [locale, expected] of Object.entries(pendingStatusByLocale)) {
  const portal = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/customer-app/portalStructure.json`), "utf8"),
  ) as {
    portalStructure: {
      accountProfile: { applicationUnderReview: string };
      sellerApplication: { statuses: { pending: string; under_review: string } };
    };
  };
  const shell = JSON.parse(readFileSync(join(process.cwd(), `locales/${locale}/shell.json`), "utf8")) as {
    licenseSidebar: { sellerApplicationPendingStatus: string };
  };

  assert.equal(portal.portalStructure.accountProfile.applicationUnderReview, expected, locale);
  assert.equal(
    sellerApplicationDisplayStatusLabel("pending", (key) => {
      if (key.endsWith("applicationUnderReview")) {
        return portal.portalStructure.accountProfile.applicationUnderReview;
      }
      if (key.endsWith("statuses.pending")) return portal.portalStructure.sellerApplication.statuses.pending;
      if (key.endsWith("statuses.under_review")) {
        return portal.portalStructure.sellerApplication.statuses.under_review;
      }
      return key;
    }),
    expected,
    locale,
  );
  if (locale !== "en") {
    assert.equal(portal.portalStructure.sellerApplication.statuses.pending, expected, locale);
    assert.equal(portal.portalStructure.sellerApplication.statuses.under_review, expected, locale);
    assert.equal(shell.licenseSidebar.sellerApplicationPendingStatus, expected, locale);
  }
}

console.log("pending-seller-route-access.test.ts: ok");
