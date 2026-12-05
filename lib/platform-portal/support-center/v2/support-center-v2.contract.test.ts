import assert from "node:assert/strict";
import {
  authorizeInternalCustomerOps,
  isForbiddenInternalOpsSurface,
  PLATFORM_SUPPORT_INTERNAL_CUSTOMER_OPS_CAPABILITY,
} from "./internal-customer-ops-capability";
import {
  getProfessionalServicesCatalogStatus,
  mayStartProfessionalServiceWork,
  PROFESSIONAL_SERVICES_CHECKOUT_LIVE,
} from "./professional-services-catalog";
import {
  attemptSecureAccessAction,
  detectCredentialFreeTextRisk,
  SECURE_ACCESS_VAULT_LIVE,
} from "./secure-access-contract";
import { buildCustomerOpsPanelModel } from "./customer-ops-panel";
import { explainSharedMarketingPublishGateAuthority } from "./shared-marketing-gate-authority";
import {
  COMMUNICATION_CENTER_QUEUED_DEFECTS,
  listQueuedCommunicationCenterDefects,
} from "./communication-center-queued-defects";
import type { PlatformSupportTicketsListItem } from "@/lib/platform-portal/support-tickets-read-adapter";

const ticket: PlatformSupportTicketsListItem = {
  id: "00000000-0000-4000-8000-00000000t001",
  company_id: "00000000-0000-4000-8000-00000000a001",
  company_name: "Example Org",
  title: "Need install help",
  description_preview: "Preview",
  category: "technical",
  priority: "normal",
  status: "open",
  channel: "merchant",
  source_locale: null,
  related_module: "sales_partner_merchant",
  assigned_support_owner_id: null,
  attachment_count: 0,
  product_label: "Sales Partner Merchant",
  created_at: "2026-12-04T00:00:00.000Z",
  updated_at: "2026-12-04T00:00:00.000Z",
  resolved_at: null,
};

function main() {
  assert.equal(SECURE_ACCESS_VAULT_LIVE, false);
  assert.equal(PROFESSIONAL_SERVICES_CHECKOUT_LIVE, false);

  const deniedApp = authorizeInternalCustomerOps({
    pathname: "/app/support",
    role: "platform_support",
    assignmentActive: true,
    hasInternalCustomerOpsCapability: true,
    authenticated: true,
  });
  assert.equal(deniedApp.ok, false);
  if (!deniedApp.ok) assert.equal(deniedApp.code, "wrong_surface");

  const deniedAdminOnly = authorizeInternalCustomerOps({
    pathname: "/platform/support",
    role: "super_admin",
    assignmentActive: true,
    hasInternalCustomerOpsCapability: false,
    authenticated: true,
  });
  assert.equal(deniedAdminOnly.ok, false);
  if (!deniedAdminOnly.ok) assert.equal(deniedAdminOnly.code, "missing_capability");

  const allowed = authorizeInternalCustomerOps({
    pathname: "/platform/support",
    role: "platform_support",
    assignmentActive: true,
    hasInternalCustomerOpsCapability: true,
    authenticated: true,
  });
  assert.equal(allowed.ok, true);
  if (allowed.ok) {
    assert.equal(allowed.capability, PLATFORM_SUPPORT_INTERNAL_CUSTOMER_OPS_CAPABILITY);
    assert.equal(allowed.secureAccessLive, false);
  }

  assert.equal(isForbiddenInternalOpsSurface("/app/support/xyz"), true);
  assert.equal(isForbiddenInternalOpsSurface("/platform/support"), false);

  const catalog = getProfessionalServicesCatalogStatus();
  assert.equal(catalog.liveCheckout, false);
  assert.equal(catalog.publishedOffers.length, 0);
  assert.ok(catalog.drafts.length >= 5);
  assert.equal(mayStartProfessionalServiceWork({ orderState: "paid" }).allowed, false);

  const vault = attemptSecureAccessAction({
    action: "reveal_reference",
    ticketId: ticket.id,
    actorAuthorized: true,
  });
  assert.equal(vault.ok, false);
  if (!vault.ok) assert.equal(vault.code, "vault_not_activated");
  assert.equal(detectCredentialFreeTextRisk("password=hunter2example"), true);

  const panel = buildCustomerOpsPanelModel({
    ticket,
    actor: {
      pathname: "/platform/support",
      role: "platform_support",
      assignmentActive: true,
      hasInternalCustomerOpsCapability: true,
      authenticated: true,
    },
    verifiedDomain: "customer.example",
  });
  assert.equal(panel.access.ok, true);
  assert.equal(panel.secureAccessVaultLive, false);
  assert.equal(panel.paidServiceStatusCode, "catalog_prepared_not_published");
  assert.equal(
    panel.actions.find((a) => a.id === "open_website")?.available,
    true,
  );
  assert.equal(
    panel.actions.find((a) => a.id === "secure_access")?.available,
    false,
  );
  assert.notEqual(panel.productLabel, "kompis_web");

  // APP channel alone must never invent Buddy Web.
  const appOnly = buildCustomerOpsPanelModel({
    ticket: {
      ...ticket,
      channel: "app_portal",
      related_module: "app_portal",
      product_label: null,
    },
    actor: {
      pathname: "/platform/support",
      role: "platform_support",
      assignmentActive: true,
      hasInternalCustomerOpsCapability: true,
      authenticated: true,
    },
    productLabels: {
      account: "Account support",
      kompis_web: "Buddy Web",
    },
  });
  assert.equal(appOnly.productLabel, "Account support");
  assert.equal(appOnly.compactAccountContext, true);
  assert.notEqual(appOnly.productLabel, "Buddy Web");

  const marketing = explainSharedMarketingPublishGateAuthority();
  assert.equal(marketing.parallelGateAllowed, false);
  assert.equal(marketing.compileTimeDefault, false);
  assert.match(marketing.v14ReportNote, /Agent 4/);

  assert.equal(listQueuedCommunicationCenterDefects().length, 4);
  assert.equal(COMMUNICATION_CENTER_QUEUED_DEFECTS[0]?.id, "CC-D01");

  console.log("support-center-v2.contract.test.ts: ok");
}

main();
