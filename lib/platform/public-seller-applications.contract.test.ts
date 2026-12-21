import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const ROOT = process.cwd();
const LOCALES = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;

test("platform sellers overview loads public seller applications", () => {
  const page = readFileSync(join(ROOT, "lib/platform/sellers-action-page.tsx"), "utf8");
  const panel = readFileSync(join(ROOT, "components/platform/sellers/CertifiedSellersLivePanel.tsx"), "utf8");
  const api = readFileSync(join(ROOT, "app/api/platform/sellers/public-applications/route.ts"), "utf8");
  const ui = readFileSync(join(ROOT, "components/platform/sellers/PublicSellerApplicationsPanel.tsx"), "utf8");
  const detail = readFileSync(join(ROOT, "components/platform/sellers/PublicSellerApplicationDetailPanel.tsx"), "utf8");
  const decide = readFileSync(join(ROOT, "app/api/platform/sellers/public-applications/decide/route.ts"), "utf8");
  const detailApi = readFileSync(join(ROOT, "app/api/platform/sellers/public-applications/[id]/route.ts"), "utf8");
  const detailPage = readFileSync(join(ROOT, "app/platform/sellers/applications/[id]/page.tsx"), "utf8");
  assert.match(page, /buildPublicSellerApplicationsLabels/);
  assert.match(panel, /PublicSellerApplicationsPanel/);
  assert.match(ui, /\/api\/platform\/sellers\/public-applications/);
  assert.match(ui, /publicSellerApplicationDetailHref/);
  assert.match(api, /list_platform_public_seller_applications/);
  assert.match(detail, /\/api\/platform\/sellers\/public-applications\/decide/);
  assert.match(detailApi, /fetchPublicSellerApplicationDetail/);
  assert.match(detailApi, /promoteCanonicalCspAfterPublicApproval/);
  assert.match(detail, /salesRightsOpen/);
  assert.match(detailPage, /PublicSellerApplicationDetailPanel/);
  assert.match(decide, /decide_platform_public_seller_application/);
  assert.match(decide, /promoteCanonicalCspAfterPublicApproval/);
  assert.match(decide, /reassertPublicSellerApprovalAfterCspPromote/);
  assert.match(decide, /fetchPublicSellerApplicationDetail/);
  assert.match(decide, /deliverPublicSellerDecisionEmail/);
  assert.match(detailApi, /reassertPublicSellerApprovalAfterCspPromote/);
  assert.match(detail, /decisionSavedStatusMismatch/);
  assert.match(detail, /confirmApproveConsequence/);
  assert.doesNotMatch(decide, /lastDecisionReason|last_decision_reason/);
  const signup = readFileSync(join(ROOT, "app/api/marketing/growth-partner-signup/route.ts"), "utf8");
  assert.match(signup, /ensureCanonicalCspPartnerForPublicSeller/);
  const academy = readFileSync(join(ROOT, "app/api/certified-sales-partner/academy/courses/route.ts"), "utf8");
  assert.match(academy, /preparePublicSellerSalesJourney/);
  const certificates = readFileSync(join(ROOT, "app/api/certified-sales-partner/academy/certificates/route.ts"), "utf8");
  assert.match(certificates, /preparePublicSellerSalesJourney/);
  assert.match(certificates, /certifiedSellerSignaturePartnerActive/);
  assert.match(certificates, /publicSellerCertificationComplete/);
  assert.match(certificates, /learnerCertificationPassed/);
  assert.match(certificates, /growthPartnerProductCertificationAllowsSale/);
  assert.match(certificates, /productSalesRightsGranted/);
  assert.match(certificates, /passedProductKeys/);
  const access = readFileSync(join(ROOT, "app/api/partners-portal/access/route.ts"), "utf8");
  assert.match(access, /preparePublicSellerSalesJourney/);
  const detailLoader = readFileSync(join(ROOT, "lib/platform/public-seller-application-detail.ts"), "utf8");
  assert.match(detailLoader, /learnerCertificationPassed/);
  assert.match(detailLoader, /publicSellerCertificationComplete/);
  const partnersApi = readFileSync(join(ROOT, "app/api/platform/sellers/partners/route.ts"), "utf8");
  assert.match(partnersApi, /overlayCspOverviewActiveSellerStats/);
  const catalog = readFileSync(
    join(ROOT, "lib/sales-partner-commercial-product/seller-aipify-catalog-load.ts"),
    "utf8",
  );
  const overlay = readFileSync(
    join(ROOT, "lib/sales-partner-commercial-product/public-seller-catalog-overlay.ts"),
    "utf8",
  );
  const canonical = readFileSync(join(ROOT, "lib/platform/public-seller-canonical-csp.ts"), "utf8");
  assert.match(catalog, /preparePublicSellerSalesJourney/);
  assert.match(catalog, /loadEligiblePublicSellerPublishedCatalogSeed/);
  assert.match(catalog, /csp_get_partner_overview/);
  assert.match(canonical, /csp_sales_products/);
  assert.match(canonical, /publicSellerRegistryEligible/);
  assert.match(canonical, /learner_auth_user_id/);
  assert.match(overlay, /growthPartnerProductCertificationAllowsSale/);
  assert.match(overlay, /loadPublicSellerCertificationStatusByProductKey/);
});

test("public seller application labels exist in every active platform locale", () => {
  for (const locale of LOCALES) {
    const raw = JSON.parse(readFileSync(join(ROOT, "locales", locale, "platform.json"), "utf8")) as {
      sellers?: { publicApplications?: Record<string, unknown> };
    };
    const block = raw.sellers?.publicApplications;
    assert.ok(block, `missing publicApplications in ${locale}`);
    for (const key of [
      "title",
      "subtitle",
      "emptyTitle",
      "emptyBody",
      "emptyAction",
      "colReference",
      "openApplication",
      "approve",
      "requestInfo",
      "reject",
      "notProvided",
      "labelSalesBackground",
      "labelGender",
      "genderFemale",
      "genderMale",
      "genderOther",
      "genderPreferNot",
      "reasonRequired",
      "approveBlockedRegistry",
      "registryUnavailable",
      "registryStatusArchived",
      "registryStatusSuspended",
      "decisionUnavailable",
      "decisionSavedStatusMismatch",
      "confirmOrganization",
      "confirmEnvironment",
      "confirmCurrentState",
      "confirmExpectedState",
      "confirmConsequences",
      "confirmRequiredPermissions",
      "confirmWorking",
      "recruitingOrganization",
      "environmentProduction",
      "environmentPreview",
      "confirmApproveExpected",
      "confirmApproveConsequence",
      "confirmRequiredPermissionsValue",
    ]) {
      assert.equal(typeof block[key], "string", `${locale} missing ${key}`);
      assert.ok(String(block[key]).trim(), `${locale} empty ${key}`);
    }
  }
});
