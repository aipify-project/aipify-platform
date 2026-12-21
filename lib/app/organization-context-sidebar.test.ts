import assert from "node:assert/strict";
import {
  isPhantomUnsubscribedAppLicense,
  isRealOrganizationMissingState,
  isTransientOrganizationContext,
  resolveOrganizationPlanLabel,
  resolveOrganizationStatusLabel,
  resolveProfileOrganizationFallback,
  resolveSidebarOrganizationDisplay,
  resolveSidebarPhaseAfterFetch,
  shouldRetryOrganizationContextFetch,
} from "@/lib/app/organization-context-sidebar";
import type { AppOrganizationContext } from "@/lib/tenant/resolve-app-organization-context";

const LABELS = {
  contextLoading: "Loading organization context…",
  contextUnavailable: "Could not load organization context. Refresh the page.",
  organizationMissing: "Organization context missing",
  notAssigned: "Not assigned",
  statusActive: "Active",
  statusGrace: "Grace period",
  statusPaused: "Paused",
  statusUnknown: "Unknown",
  notConfigured: "Not configured",
  sellerProgram: "Sales Partner",
  sellerRoleGrowthPartner: "Growth Partner",
  sellerRoleCertified: "Certified Sales Partner",
  sellerStatusActive: "Active",
  sellerApplicationPendingProgram: "Seller application",
  sellerApplicationPendingStatus: "Under review",
  sellerApplicantAccountType: "Seller applicant",
  sellerAccountType: "Seller",
  sellerStatusApproved: "Approved",
  sellerStatusCertificationRequired: "Approved – certification required",
  sellerStatus: "Seller status",
  sellerCertification: "Certification",
  sellerCertificationRemaining: "Remaining",
  sellerCertificationComplete: "Complete",
  sellerStatusBlocked: "Blocked",
};

function readyContext(overrides: Partial<AppOrganizationContext> = {}): AppOrganizationContext {
  return {
    authenticated: true,
    state: "ready",
    user_role: "owner",
    organization_role: "owner",
    company_id: "company-1",
    customer_id: "customer-1",
    organization_id: "org-1",
    workspace_name: "Customer Org",
    licensed_to: "Customer Org",
    plan_name: "Business",
    license_status: "active",
    has_customer: true,
    has_organization_membership: true,
    has_app_access: true,
    can_access_self_support: true,
    eligible_organization_count: null,
    ...overrides,
  };
}

console.log("organization-context-sidebar.test.ts");

assert.equal(isRealOrganizationMissingState("membership_missing"), true);
assert.equal(isRealOrganizationMissingState("ready"), false);

assert.equal(
  isTransientOrganizationContext(
    readyContext({ state: "access_denied", has_organization_membership: true }),
  ),
  true,
);

assert.deepEqual(resolveProfileOrganizationFallback({ companyName: "Unonight", isPlatform: false }), {
  workspaceName: "Unonight",
  licensedTo: "Unonight",
});
assert.equal(resolveProfileOrganizationFallback({ companyName: "Aipify Group AS", isPlatform: true }), null);

const loadingDisplay = resolveSidebarOrganizationDisplay({
  phase: "loading",
  context: null,
  profileFallback: null,
  labels: LABELS,
});
assert.equal(loadingDisplay.workspaceName, LABELS.contextLoading);
assert.equal(loadingDisplay.licensedTo, LABELS.contextLoading);

const readyDisplay = resolveSidebarOrganizationDisplay({
  phase: "ready",
  context: readyContext(),
  profileFallback: null,
  labels: LABELS,
});
assert.equal(readyDisplay.workspaceName, "Customer Org");
assert.equal(readyDisplay.licensedTo, "Customer Org");
assert.equal(readyDisplay.statusLabel, LABELS.statusActive);

const degradedReady = resolveSidebarPhaseAfterFetch({
  fetchResult: { ok: false, reason: "http" },
  context: null,
  profileFallback: { companyName: "Customer Org", isPlatform: false },
});
assert.equal(degradedReady, "ready");

const transientPhase = resolveSidebarPhaseAfterFetch({
  fetchResult: { ok: false, reason: "http" },
  context: null,
  profileFallback: null,
});
assert.equal(transientPhase, "transient_error");

assert.equal(
  resolveSidebarPhaseAfterFetch({
    fetchResult: { ok: true, context: readyContext({ state: "membership_missing" }) },
    context: readyContext({ state: "membership_missing" }),
    profileFallback: { companyName: "Customer Org", isPlatform: false },
  }),
  "organization_missing",
);

const selectionRequiredContext = readyContext({
  state: "selection_required",
  eligible_organization_count: 2,
});
assert.equal(isRealOrganizationMissingState("selection_required"), true);
assert.equal(isTransientOrganizationContext(selectionRequiredContext), false);
assert.equal(
  resolveSidebarPhaseAfterFetch({
    fetchResult: { ok: true, context: selectionRequiredContext },
    context: selectionRequiredContext,
    profileFallback: { companyName: "Customer Org", isPlatform: false },
  }),
  "organization_missing",
);

assert.equal(
  shouldRetryOrganizationContextFetch({
    fetchResult: { ok: false, reason: "http" },
    context: null,
    attemptIndex: 0,
    maxAttempts: 3,
  }),
  true,
);

const executionError = readyContext({
  state: "database_execution_error",
  workspace_name: null,
  licensed_to: null,
  plan_name: null,
  has_customer: false,
  has_organization_membership: false,
});
assert.equal(isTransientOrganizationContext(executionError), true);
assert.equal(
  resolveSidebarPhaseAfterFetch({
    fetchResult: { ok: true, context: executionError },
    context: executionError,
    profileFallback: null,
  }),
  "transient_error",
);

const profileOnlyDisplay = resolveSidebarOrganizationDisplay({
  phase: "ready",
  context: null,
  profileFallback: { companyName: "Customer Org", isPlatform: false },
  labels: LABELS,
});
assert.equal(profileOnlyDisplay.workspaceName, "Customer Org");
assert.equal(profileOnlyDisplay.licensedTo, "Customer Org");
assert.notEqual(profileOnlyDisplay.licensedTo, "Aipify Group AS");

const phantomSeller = readyContext({
  organization_role: "growth_partner",
  plan_name: "Business",
  license_status: "paused",
  state: "subscription_inactive",
  has_app_access: false,
});
assert.equal(isPhantomUnsubscribedAppLicense(phantomSeller), true);
assert.equal(resolveOrganizationStatusLabel(phantomSeller, LABELS), LABELS.sellerStatusActive);
assert.equal(resolveOrganizationPlanLabel(phantomSeller, LABELS), LABELS.sellerRoleGrowthPartner);

const phantomSellerDisplay = resolveSidebarOrganizationDisplay({
  phase: "ready",
  context: phantomSeller,
  profileFallback: null,
  labels: LABELS,
});
assert.equal(phantomSellerDisplay.planName, LABELS.sellerRoleGrowthPartner);
assert.equal(phantomSellerDisplay.statusLabel, LABELS.sellerStatusActive);

const pendingSellerDisplay = resolveSidebarOrganizationDisplay({
  phase: "ready",
  context: readyContext({
    plan_name: null,
    license_status: null,
    has_app_access: false,
  }),
  profileFallback: null,
  labels: LABELS,
  sellerApplicationPending: true,
});
assert.equal(pendingSellerDisplay.planName, LABELS.sellerApplicantAccountType);
assert.equal(pendingSellerDisplay.statusLabel, LABELS.sellerApplicationPendingStatus);

const approvedSellerDisplay = resolveSidebarOrganizationDisplay({
  phase: "ready",
  context: readyContext({
    plan_name: null,
    license_status: null,
    has_app_access: false,
  }),
  profileFallback: null,
  labels: LABELS,
  personalSellerJourney: { stage: "approved_training", certificationStatus: "pending" },
});
assert.equal(approvedSellerDisplay.planName, LABELS.sellerAccountType);
assert.equal(approvedSellerDisplay.statusLabel, LABELS.sellerStatusCertificationRequired);
assert.equal(approvedSellerDisplay.certificationLabel, LABELS.sellerCertificationRemaining);
assert.equal(approvedSellerDisplay.sellerJourneyActive, true);

const activeSellerSeat = readyContext({
  organization_role: "growth_partner",
  plan_name: "Business",
  license_status: "active",
  has_app_access: true,
});
assert.equal(isPhantomUnsubscribedAppLicense(activeSellerSeat), false);
assert.equal(resolveOrganizationStatusLabel(activeSellerSeat, LABELS), LABELS.statusActive);

const realPausedNonBusiness = readyContext({
  organization_role: "owner",
  plan_name: "Growth",
  license_status: "paused",
  state: "subscription_inactive",
  has_app_access: false,
});
assert.equal(isPhantomUnsubscribedAppLicense(realPausedNonBusiness), false);
assert.equal(resolveOrganizationStatusLabel(realPausedNonBusiness, LABELS), LABELS.statusPaused);

console.log("organization-context-sidebar.test.ts: all assertions passed");
