import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  assertTermsAreNotCommissionEngine,
  evaluateRecruitmentTermsGate,
  hashSellerCommissionTermsBody,
  normalizeTermsLocale,
  parseSellerCommissionTermsDocument,
  resolveSellerCommissionTermsLocale,
  sellerRequiresTermsReacceptance,
  SELLER_COMMISSION_TERMS_CONTRACT_ID,
  SELLER_COMMISSION_TERMS_CORE_RPCS,
  SELLER_COMMISSION_TERMS_SETTINGS_HREF,
  SELLER_COMMISSION_TERMS_WRITES_ACTIVATED,
  validateApplicationTermsAcceptance,
  validateSellerCommissionTermsDraft,
  type SellerCommissionTermsPublicView,
  type SellerCommissionTermsVersionSnapshot,
} from "./seller-commission-terms";
import {
  sanitizeSellerCommissionTermsHtml,
  sellerCommissionTermsBodyIsEmpty,
} from "./seller-commission-terms-sanitize";

assert.equal(normalizeTermsLocale("en-US"), "en");
assert.equal(normalizeTermsLocale("nb-NO"), "no");
assert.equal(normalizeTermsLocale("nn"), "no");
assert.equal(normalizeTermsLocale("pl"), "pl");
assert.equal(normalizeTermsLocale("fr-FR"), null);
assert.equal(resolveSellerCommissionTermsLocale("en-US", "no"), "en");
assert.equal(resolveSellerCommissionTermsLocale("", "nb-NO"), "no");
assert.equal(resolveSellerCommissionTermsLocale("fr-FR", "en"), null);
assert.equal(SELLER_COMMISSION_TERMS_CONTRACT_ID, "sales_partner_seller_commission_terms_v1");
assert.equal(SELLER_COMMISSION_TERMS_WRITES_ACTIVATED, false);
assert.equal(
  SELLER_COMMISSION_TERMS_SETTINGS_HREF,
  "/app/sales-partner/settings?tab=commission",
);

const finance = assertTermsAreNotCommissionEngine();
assert.equal(finance.termsDocumentIsCalculationEngine, false);
assert.equal(finance.ratesSource, "product_variant_billing_interval_core");

// Sanitize strips scripts / event handlers; keeps headings and links.
{
  const dirty =
    '<h2 onclick="alert(1)">Seller relationship</h2><p>Earn after qualification.</p>' +
    '<a href="javascript:alert(1)">bad</a><a href="https://example.com/x">ok</a>' +
    "<script>evil()</script>";
  const clean = sanitizeSellerCommissionTermsHtml(dirty);
  assert.equal(clean.includes("script"), false);
  assert.equal(clean.includes("onclick"), false);
  assert.equal(clean.includes("javascript:"), false);
  assert.match(clean, /<h2>/);
  assert.match(clean, /https:\/\/example\.com\/x/);
  assert.equal(sellerCommissionTermsBodyIsEmpty(clean), false);
  assert.equal(sellerCommissionTermsBodyIsEmpty("<p>   </p>"), true);
}

// Draft validation
{
  const bad = validateSellerCommissionTermsDraft({
    title: "",
    locale: "en",
    bodyHtml: "<p></p>",
    idempotencyKey: "k1",
  });
  assert.equal(bad.ok, false);

  const good = validateSellerCommissionTermsDraft({
    title: "Acme seller terms",
    locale: "en",
    bodyHtml: "<h2>Commission</h2><p>Product rates apply.</p>",
    idempotencyKey: "k1",
  });
  assert.equal(good.ok, true);
  const regional = validateSellerCommissionTermsDraft({
    title: "Acme seller terms",
    locale: "nb-NO",
    bodyHtml: "<h2>Commission</h2><p>Product rates apply.</p>",
    idempotencyKey: "k1",
  });
  assert.equal(regional.ok, true);
  if (regional.ok) assert.equal(regional.value.locale, "no");
  const unsupported = validateSellerCommissionTermsDraft({
    title: "Acme seller terms",
    locale: "fr-FR",
    bodyHtml: "<h2>Commission</h2><p>Product rates apply.</p>",
    idempotencyKey: "k1",
  });
  assert.equal(unsupported.ok, false);
  if (good.ok) {
    assert.equal(good.value.contentHash.length, 64);
    assert.equal(
      good.value.contentHash,
      hashSellerCommissionTermsBody(good.value.bodyHtmlSanitized),
    );
  }
}

const published: SellerCommissionTermsVersionSnapshot = {
  versionId: "11111111-1111-1111-1111-111111111111",
  versionNumber: 2,
  locale: "en",
  title: "Acme seller terms",
  bodyHtmlSanitized: "<p>Terms</p>",
  contentHash: hashSellerCommissionTermsBody("<p>Terms</p>"),
  status: "published",
  publishedAt: "2026-12-17T00:00:00.000Z",
  effectiveAt: "2026-12-17T00:00:00.000Z",
};

// Recruitment gate: missing / draft / published
{
  assert.equal(evaluateRecruitmentTermsGate({ published: null }).ok, false);
  const draftOnly = evaluateRecruitmentTermsGate({
    published: { ...published, status: "draft", publishedAt: null },
  });
  assert.equal(draftOnly.ok, false);
  if (!draftOnly.ok) assert.equal(draftOnly.reason, "terms_draft_only");

  const ready = evaluateRecruitmentTermsGate({ published });
  assert.equal(ready.ok, true);
}

const publicView: SellerCommissionTermsPublicView = {
  organizationId: "org-a",
  programId: "prog-a",
  companyDisplayName: "Acme",
  companyLogoPath: "/logo.png",
  versionId: published.versionId,
  versionNumber: published.versionNumber,
  locale: published.locale,
  title: published.title,
  bodyHtmlSanitized: published.bodyHtmlSanitized,
  contentHash: published.contentHash,
  publishedAt: published.publishedAt!,
  effectiveAt: published.effectiveAt!,
};

// Acceptance: consent, stale version, cross-company, happy path
{
  const unchecked = validateApplicationTermsAcceptance({
    consentAccepted: false,
    organizationId: "org-a",
    programId: "prog-a",
    applicantIdentity: "seller@example.com",
    acceptedVersionId: publicView.versionId,
    acceptedVersionNumber: publicView.versionNumber,
    acceptedLocale: "en",
    acceptedContentHash: publicView.contentHash,
    published: publicView,
  });
  assert.equal(unchecked.ok, false);
  if (!unchecked.ok) assert.equal(unchecked.reason, "consent_required");

  const stale = validateApplicationTermsAcceptance({
    consentAccepted: true,
    organizationId: "org-a",
    programId: "prog-a",
    applicantIdentity: "seller@example.com",
    acceptedVersionId: publicView.versionId,
    acceptedVersionNumber: 1,
    acceptedLocale: "en",
    acceptedContentHash: publicView.contentHash,
    published: publicView,
  });
  assert.equal(stale.ok, false);
  if (!stale.ok) assert.equal(stale.reason, "stale_or_invalid_version");

  const cross = validateApplicationTermsAcceptance({
    consentAccepted: true,
    organizationId: "org-b",
    programId: "prog-a",
    applicantIdentity: "seller@example.com",
    acceptedVersionId: publicView.versionId,
    acceptedVersionNumber: publicView.versionNumber,
    acceptedLocale: "en",
    acceptedContentHash: publicView.contentHash,
    published: publicView,
  });
  assert.equal(cross.ok, false);
  if (!cross.ok) assert.equal(cross.reason, "cross_company_forbidden");

  const ok = validateApplicationTermsAcceptance({
    consentAccepted: true,
    organizationId: "org-a",
    programId: "prog-a",
    applicantIdentity: "seller@example.com",
    acceptedVersionId: publicView.versionId,
    acceptedVersionNumber: publicView.versionNumber,
    acceptedLocale: "en",
    acceptedContentHash: publicView.contentHash,
    published: publicView,
  });
  assert.equal(ok.ok, true);
}

// Language switch alone never requires reacceptance — version_number only.
{
  assert.equal(
    sellerRequiresTermsReacceptance({
      acceptedVersionNumber: 2,
      currentPublishedVersionNumber: 2,
    }),
    false,
  );
  assert.equal(
    sellerRequiresTermsReacceptance({
      acceptedVersionNumber: 2,
      currentPublishedVersionNumber: 3,
    }),
    true,
  );
  assert.equal(
    sellerRequiresTermsReacceptance({
      acceptedVersionNumber: null,
      currentPublishedVersionNumber: 1,
    }),
    true,
  );
}

// Core snake_case → UI document mapping (Agent 7 panels).
{
  const doc = parseSellerCommissionTermsDocument({
    version_id: "22222222-2222-2222-2222-222222222222",
    version_number: 3,
    locale: "no",
    title: "Vilkår",
    body_html_sanitized: "<p>Godkjente vilkår</p>",
    content_hash: "a".repeat(64),
    status: "published",
    organization_id: "org-a",
    program_id: "prog-a",
    company_display_name: "Acme",
  });
  assert.ok(doc);
  assert.equal(doc?.version, 3);
  assert.equal(doc?.language, "no");
  assert.equal(doc?.versionId, "22222222-2222-2222-2222-222222222222");
  assert.equal(doc?.contentHash?.length, 64);
}

// SQL candidates — final correction contract
{
  const root = process.cwd();
  const termsSql = readFileSync(
    join(root, SELLER_COMMISSION_TERMS_CORE_RPCS.sqlCandidate),
    "utf8",
  );
  assert.match(termsSql, /_sp_seller_commission_terms_sanitize_html/);
  assert.match(termsSql, /_sp_seller_commission_terms_content_hash/);
  assert.match(termsSql, /p_body_html text/);
  assert.doesNotMatch(termsSql, /p_body_html_sanitized text,/);
  assert.doesNotMatch(termsSql, /p_content_hash text,/);
  assert.match(termsSql, /platform_language_definitions/);
  assert.match(termsSql, /sp_seller_terms_one_draft_per_locale_uidx/);
  assert.match(termsSql, /get_seller_sales_partner_commission_terms/);
  assert.match(termsSql, /reaccept_seller_sales_partner_commission_terms/);
  assert.match(termsSql, /NOT a commission calculation engine/i);
  assert.match(termsSql, /version_number is distinct from v_pub\.version_number/);
  assert.doesNotMatch(
    termsSql,
    /v_accepted\.content_hash is distinct from v_pub\.content_hash/,
  );

  const gateSql = readFileSync(
    join(root, SELLER_COMMISSION_TERMS_CORE_RPCS.recruitmentGateSqlCandidate),
    "utf8",
  );
  assert.match(gateSql, /consent_required/);
  assert.match(gateSql, /terms_missing/);
  assert.match(gateSql, /stale_or_invalid_version/);
  assert.match(gateSql, /for update/);
  assert.match(gateSql, /publish_sales_partner_recruitment_landing/);
  assert.match(gateSql, /locale_versions/);
  assert.doesNotMatch(gateSql, /p_accepted_terms_content_hash/);

  const rollbackSql = readFileSync(
    join(root, SELLER_COMMISSION_TERMS_CORE_RPCS.rollbackSqlCandidate),
    "utf8",
  );
  assert.match(rollbackSql, /YES_PRODUCTION_ROLLBACK_SELLER_COMMISSION_TERMS_V1/);

  const termsPanel = readFileSync(
    join(root, "components/app/sales-partner-commercial/SalesPartnerSellerCommissionTermsAdminPanel.tsx"),
    "utf8",
  );
  assert.match(termsPanel, /dispatchOpenKompis/);
  assert.doesNotMatch(termsPanel, /useOptionalCompanionExperience/);
  assert.doesNotMatch(termsPanel, /SettingsActionFooter note=/);

  const termsRoute = readFileSync(
    join(root, "app/api/app/sales-partner/seller-commission-terms/route.ts"),
    "utf8",
  );
  assert.match(termsRoute, /withCompanyDisplayName/);
  assert.match(termsRoute, /workspace_name/);
  assert.match(termsRoute, /resolveSellerCommissionTermsLocale/);
  assert.match(termsRoute, /missing_locale_copy/);

  const publicTermsRoute = readFileSync(
    join(root, "app/api/public/sales-partner/seller-commission-terms/route.ts"),
    "utf8",
  );
  assert.match(publicTermsRoute, /resolveSellerCommissionTermsLocale/);
  assert.match(publicTermsRoute, /missing_locale_copy/);
  assert.doesNotMatch(publicTermsRoute, /toLowerCase\(\)/);

  const sellerViewRoute = readFileSync(
    join(root, "app/api/app/sales-partner/seller-commission-terms/seller-view/route.ts"),
    "utf8",
  );
  assert.match(sellerViewRoute, /resolveSellerCommissionTermsLocale/);
  assert.match(sellerViewRoute, /missing_locale_copy/);

  const reacceptRoute = readFileSync(
    join(root, "app/api/app/sales-partner/seller-commission-terms/reaccept/route.ts"),
    "utf8",
  );
  assert.match(reacceptRoute, /SELLER_COMMISSION_TERMS_CORE_RPCS\.reaccept/);
  assert.match(reacceptRoute, /termsAccepted === true/);
  assert.match(reacceptRoute, /consent_required/);
  assert.match(reacceptRoute, /Unauthorized/);
  assert.doesNotMatch(reacceptRoute, /createServiceRoleClient/);

  const viewer = readFileSync(
    join(root, "components/app/sales-partner-commercial/SellerCommissionTermsViewerPanel.tsx"),
    "utf8",
  );
  assert.match(viewer, /seller-commission-terms\/reaccept/);
  assert.match(viewer, /checked=\{consent\}/);
  assert.match(viewer, /disabled=\{!consent \|\| accepting\}/);
  assert.match(viewer, /const \[consent, setConsent\] = useState\(false\)/);
  assert.doesNotMatch(viewer, /const \[consent, setConsent\] = useState\(true\)/);
}

console.log("seller-commission-terms.test.ts: ok");
