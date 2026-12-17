import assert from "node:assert/strict";
import test from "node:test";
import {
  buildSellerCommissionTermsStarterHtml,
  evaluateSellerCommissionTermsReadiness,
  normalizeSellerCommissionTermsDraft,
  toPublicSellerCommissionTerms,
  validateTermsAcceptancePayload,
  type SellerCommissionTermsDocument,
} from "./seller-commission-terms";
import { sanitizeSellerCommissionTermsHtml } from "./seller-commission-terms-sanitize";

test("sanitize strips scripts and unsafe hrefs", () => {
  const html = sanitizeSellerCommissionTermsHtml(
    `<p onclick="alert(1)">Hello</p><a href="javascript:alert(1)">x</a><script>evil()</script><a href="https://customer.example/terms">ok</a>`,
  );
  assert.equal(html.includes("<script"), false);
  assert.equal(html.toLowerCase().includes("onclick"), false);
  assert.equal(html.includes("javascript:"), false);
  assert.match(html, /https:\/\/customer\.example\/terms/);
});

test("normalize draft requires title and body", () => {
  assert.equal(normalizeSellerCommissionTermsDraft({ title: "", bodyHtml: "<p>x</p>" }).ok, false);
  assert.equal(normalizeSellerCommissionTermsDraft({ title: "Terms", bodyHtml: "" }).ok, false);
  const ok = normalizeSellerCommissionTermsDraft({
    title: " Seller terms ",
    bodyHtml: "<p>Body</p><script>x</script>",
    language: "NO",
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.title, "Seller terms");
    assert.equal(ok.language, "no");
    assert.equal(ok.bodyHtml.includes("script"), false);
  }
});

test("readiness blocks recruitment without published terms", () => {
  const blocked = evaluateSellerCommissionTermsReadiness(null);
  assert.equal(blocked.blocksRecruitment, true);
  assert.equal(blocked.reason, "missing_published_terms");

  const published: SellerCommissionTermsDocument = {
    documentId: "d1",
    organizationId: "org",
    sellerProgramId: "prog",
    language: "en",
    title: "Terms",
    bodyHtml: "<p>OK</p>",
    status: "published",
    version: 2,
    effectiveAt: "2026-12-01T00:00:00.000Z",
    publishedAt: "2026-12-01T00:00:00.000Z",
    updatedAt: null,
    companyDisplayName: "Acme",
    companyLogoUrl: null,
  };
  const ready = evaluateSellerCommissionTermsReadiness(published);
  assert.equal(ready.blocksRecruitment, false);
  assert.equal(ready.publishedVersion, 2);
});

test("public projection never returns drafts", () => {
  const draft: SellerCommissionTermsDocument = {
    documentId: "d1",
    organizationId: "org",
    sellerProgramId: "prog",
    language: "en",
    title: "Draft",
    bodyHtml: "<p>secret</p>",
    status: "draft",
    version: null,
    effectiveAt: null,
    publishedAt: null,
    updatedAt: null,
    companyDisplayName: "Acme",
    companyLogoUrl: null,
  };
  assert.equal(toPublicSellerCommissionTerms(draft), null);
});

test("acceptance requires explicit consent and rejects stale versions", () => {
  assert.equal(
    validateTermsAcceptancePayload({ accepted: false, termsVersion: 1, language: "en" }).ok,
    false,
  );
  assert.equal(
    validateTermsAcceptancePayload({
      accepted: true,
      termsVersion: 1,
      language: "en",
      expectedPublishedVersion: 2,
    }).ok,
    false,
  );
  const ok = validateTermsAcceptancePayload({
    accepted: true,
    termsVersion: 3,
    language: "sv",
    expectedPublishedVersion: 3,
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.termsVersion, 3);
    assert.equal(ok.language, "sv");
  }
});

test("starter template includes required sections", () => {
  const html = buildSellerCommissionTermsStarterHtml({
    sellerRelationship: "Seller relationship",
    commissionAndQualification: "Commission and qualification",
    settlementAndPayouts: "Settlement and payouts",
    refundsAndCancellations: "Refunds and cancellations",
    marketingRules: "Marketing rules",
    termination: "Termination",
    otherConditions: "Other company-specific conditions",
    placeholderHint: "Describe here",
  });
  assert.match(html, /Seller relationship/);
  assert.match(html, /Commission and qualification/);
  assert.match(html, /Settlement and payouts/);
  assert.match(html, /Refunds and cancellations/);
  assert.match(html, /Marketing rules/);
  assert.match(html, /Termination/);
  assert.match(html, /Other company-specific conditions/);
});
