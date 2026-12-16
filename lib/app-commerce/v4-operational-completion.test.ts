/**
 * V4 operational contracts — capacity tone, Space Pack gap, payment banner, readiness.
 */

import assert from "node:assert/strict";
import { capacityUsageTone } from "./product-capacity-authority";
import {
  PROPOSED_CAPACITY_QUOTAS_UNCONFIRMED_V4,
  PROPOSED_SPACE_PACK_ADDONS_V4,
  listSealed51ManifestKeys,
  reportSpacePackGapVsSealed51,
} from "./space-pack-manifest-gap-v4";
import { decidePaymentRequiredBanner } from "./payment-required-banner";
import { getCommercialJourneyReadinessV2 } from "./commercial-journey-readiness-v2";
import { assessVatThresholdRolling12mo, VAT_THRESHOLD_MINOR_NOK } from "../finance-operations/vat-threshold-monitor";
import { buildCustomer360SalesCommissionsView } from "../platform-portal/customer-360-sales-commissions";

{
  assert.equal(capacityUsageTone(79, 100), "green");
  assert.equal(capacityUsageTone(80, 100), "amber");
  assert.equal(capacityUsageTone(99, 100), "amber");
  assert.equal(capacityUsageTone(100, 100), "red");
  assert.equal(capacityUsageTone(0, null), "unknown");
}

{
  const keys = listSealed51ManifestKeys();
  assert.equal(keys.length, 51);
  const gap = reportSpacePackGapVsSealed51();
  assert.equal(gap.spacePacksInSealed51, false);
  assert.equal(gap.missingProposalKeys.length, 2);
  assert.equal(gap.missingStripePriceIds.length, 0);
  assert.equal(gap.locatedLivePriceIds.length, 4);
  assert.equal(PROPOSED_SPACE_PACK_ADDONS_V4.every((p) => p.inSealed51Bind === false), true);
  assert.equal(
    PROPOSED_SPACE_PACK_ADDONS_V4.every((p) => p.status === "live_ids_located_core_bind_pending"),
    true,
  );
  assert.equal(PROPOSED_CAPACITY_QUOTAS_UNCONFIRMED_V4.enforcement, "blocked_until_owner_confirmation");
}

{
  assert.equal(
    decidePaymentRequiredBanner({
      actorRole: "staff",
      payableInvoiceCount: 2,
    }).show,
    false,
  );
  const billing = decidePaymentRequiredBanner({
    actorRole: "owner",
    payableInvoiceCount: 1,
    stripeSubscriptionStatus: "past_due",
    daysPastDue: 1,
  });
  assert.equal(billing.show, true);
  if (billing.show) {
    assert.equal(billing.tone, "red");
    assert.equal(billing.cta, "pay_now");
    assert.equal(billing.requiresOwnershipCheckedHostedUrl, true);
  }
  assert.equal(
    decidePaymentRequiredBanner({
      actorRole: "owner",
      payableInvoiceCount: 1,
      verifiedPaid: true,
    }).show,
    false,
  );
}

{
  const readiness = getCommercialJourneyReadinessV2({ NODE_ENV: "test" });
  assert.equal(readiness.gates.finance_rls_p0, "ready_code");
  assert.ok(!readiness.exactYesTokensRemaining.includes(
    "YES_PRODUCTION_PLATFORM_INVOICE_ECONOMIC_CLASSIFICATIONS_RLS_P0_V1_20261208",
  ));
  assert.ok(readiness.exactYesTokensRemaining.includes("YES_PRODUCTION_AIPIFY_DEMO_ORDINARY_CUSTOMER_ORG_V1"));
}

{
  const warn = assessVatThresholdRolling12mo({
    qualifyingTurnoverMinor: VAT_THRESHOLD_MINOR_NOK.warn,
    organizationId: "org-fixture",
    periodEndIsoDate: "2026-12-16",
  });
  assert.equal(warn.level, "warn");
  assert.equal(warn.autoRegistrationForbidden, true);
  const critical = assessVatThresholdRolling12mo({
    qualifyingTurnoverMinor: VAT_THRESHOLD_MINOR_NOK.critical,
    organizationId: "org-fixture",
    periodEndIsoDate: "2026-12-16",
  });
  assert.equal(critical.level, "critical");
  assert.equal(critical.communicationIntent, "vat_threshold_critical");
}

{
  const view = buildCustomer360SalesCommissionsView("cust-1");
  assert.equal(view.sellersHubHref, "/platform/sellers");
  assert.equal(view.commissionsHref, "/platform/billing/commissions");
  assert.equal(view.crossTenantForbidden, true);
}

console.log("v4-operational-completion.test.ts: ok");
