import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  assertTermsAreNotCommissionEngine,
  evaluateRecruitmentTermsGate,
  hashSellerCommissionTermsBody,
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

// SQL candidates present and named
{
  const root = process.cwd();
  const termsSql = readFileSync(
    join(root, SELLER_COMMISSION_TERMS_CORE_RPCS.sqlCandidate),
    "utf8",
  );
  assert.match(termsSql, /save_sales_partner_seller_commission_terms_draft/);
  assert.match(termsSql, /publish_sales_partner_seller_commission_terms/);
  assert.match(termsSql, /get_public_sales_partner_seller_commission_terms/);
  assert.match(termsSql, /NOT a commission calculation engine/i);

  const gateSql = readFileSync(
    join(
      root,
      "docs/platform/sql-candidates/sales_partner_seller_commission_terms_recruitment_gate_v1.sql",
    ),
    "utf8",
  );
  assert.match(gateSql, /consent_required/);
  assert.match(gateSql, /terms_missing/);
  assert.match(gateSql, /stale_or_invalid_version/);
  assert.match(gateSql, /publish_sales_partner_recruitment_landing/);
}

console.log("seller-commission-terms.test.ts: ok");
