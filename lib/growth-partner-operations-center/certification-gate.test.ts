import assert from "node:assert/strict";
import test from "node:test";
import { growthPartnerSalesRightsGranted, isMissingGrowthPartnerRuntime } from "./certification-gate";
import {
  buildPendingGrowthPartnerOperationsCenter,
  stripUncertifiedSalesLinks,
} from "./pending-center";

test("sales rights stay locked until approval and certification are both complete", () => {
  assert.equal(growthPartnerSalesRightsGranted("certification_required", "pending"), false);
  assert.equal(growthPartnerSalesRightsGranted("approved", "pending"), false);
  assert.equal(growthPartnerSalesRightsGranted("certified", "pending"), false);
  assert.equal(growthPartnerSalesRightsGranted("certification_required", "certified"), false);
  assert.equal(growthPartnerSalesRightsGranted("approved", "certified"), true);
  assert.equal(growthPartnerSalesRightsGranted("approved", "passed"), true);
  assert.equal(growthPartnerSalesRightsGranted("approved", "expired"), false);
  assert.equal(growthPartnerSalesRightsGranted("approved", "revoked"), false);
});

test("missing runtime detection stays specific", () => {
  assert.equal(isMissingGrowthPartnerRuntime("function public._gpo456_access() does not exist"), true);
  assert.equal(isMissingGrowthPartnerRuntime("Access denied"), false);
});

test("pending center never invents sales metrics or links", () => {
  const pending = buildPendingGrowthPartnerOperationsCenter({
    partnerStatus: "certification_required",
    certificationStatus: "pending",
  });
  assert.equal(pending.found, true);
  assert.equal(pending.partner_status, "certification_required");
  assert.deepEqual(pending.dashboard_metrics, []);
  assert.equal("partner_link" in pending, false);
});

test("uncertified operations payload drops sales links", () => {
  const stripped = stripUncertifiedSalesLinks({
    found: true,
    partner_status: "certification_required",
    certification_status: "pending",
    partner_link: { partner_url: "https://aipify.ai/r/example" },
  }) as Record<string, unknown>;
  assert.equal("partner_link" in stripped, false);
});
