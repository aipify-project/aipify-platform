import assert from "node:assert/strict";
import test from "node:test";
import {
  countApprovedPartners,
  countPendingApplications,
  nextSettlementStep,
  parseSellersOverview,
  parseSettlementList,
  partnerMatchesStatusFilter,
  partnerStatusKind,
  suggestedPartnerStatus,
} from "./platform-sellers-view";

test("overview: parses the Core payload and keeps unreported figures null", () => {
  const o = parseSellersOverview({
    found: true,
    partners_by_status: { under_review: 2, approved: 3, needs_information: 1 },
    partners_total: 6,
    products_total: 4,
    products_published: 2,
    open_settlements: { count: 1, by_currency: { NOK: 1500 } },
    unpaid_settlements_count: 3,
  });
  assert.equal(o.partnersTotal, 6);
  assert.equal(countPendingApplications(o.partnersByStatus), 3);
  assert.equal(countApprovedPartners(o.partnersByStatus), 3);
  assert.equal(o.openSettlementsByCurrency.NOK, 1500);
  assert.equal(o.certifiedPartners, null);
  assert.equal(o.qualifiedSales, null);
  assert.equal(o.academy, null);
  assert.equal(o.partners, null);
  assert.equal(o.products, null);
});

test("overview: empty / malformed payload never fabricates numbers", () => {
  const o = parseSellersOverview(null);
  assert.equal(o.partnersTotal, null);
  assert.deepEqual(o.partnersByStatus, {});
  assert.equal(countPendingApplications(o.partnersByStatus), 0);
  assert.equal(countApprovedPartners(o.partnersByStatus), 0);
});

test("approved cohort includes Core active sellers without treating them as certified", () => {
  assert.equal(
    countApprovedPartners({ active: 1, suspended: 3, certified: 0 }),
    1,
  );
  assert.equal(partnerStatusKind("active"), "verified");
  assert.equal(partnerMatchesStatusFilter("active", "approved"), true);
  assert.equal(partnerMatchesStatusFilter("suspended", "approved"), false);
});

test("public signup certification_required stays pending review, not approved", () => {
  assert.equal(countPendingApplications({ certification_required: 2, registered: 1 }), 3);
  assert.equal(countApprovedPartners({ certification_required: 2, approved: 1 }), 1);
  assert.equal(partnerStatusKind("certification_required"), "waiting");
  assert.equal(partnerMatchesStatusFilter("certification_required", "approved"), false);
  assert.equal(suggestedPartnerStatus("certification_required"), "under_review");
});

test("overview: optional lists distinguish absent from empty", () => {
  const o = parseSellersOverview({ partners: [], products: [{ id: "p1", product_key: "k", published: true }] });
  assert.deepEqual(o.partners, []);
  assert.equal(o.products?.[0]?.productKey, "k");
  assert.equal(o.products?.[0]?.published, true);
  assert.equal(o.products?.[0]?.title, "");
  assert.equal(o.productsAppPublished, null);
  assert.equal(o.coreVariantsResolved, false);
});

test("overview: channel enrichment fields parse without inventing title keys", () => {
  const o = parseSellersOverview({
    products_app_published: 11,
    products: [
      {
        id: "1",
        product_key: "aipify_booking",
        publish_app: true,
        publish_sale: false,
        master_active: true,
        product_type: "primary",
        category_id: "booking",
      },
    ],
    core_variants_resolved: true,
    core_variants_by_key: { aipify_booking: [{ variantKey: "aipify_booking_std" }] },
  });
  assert.equal(o.productsAppPublished, 11);
  assert.equal(o.products?.[0]?.publishApp, true);
  assert.equal(o.products?.[0]?.publishSale, false);
  assert.equal(o.products?.[0]?.productType, "primary");
  assert.equal(o.products?.[0]?.categoryId, "booking");
  assert.equal(o.products?.[0]?.title, "");
  assert.equal(o.coreVariantsResolved, true);
  assert.ok(o.coreVariantsByKey?.aipify_booking);
});

test("overview: partner rows include country when Core returns it", () => {
  const o = parseSellersOverview({
    partners: [{ id: "p1", display_name: "Acme", country: "no", status: "approved", created_at: "2026-11-01T00:00:00Z" }],
  });
  assert.equal(o.partners?.[0]?.country, "no");
  assert.equal(o.partners?.[0]?.name, "Acme");
});

test("overview: enriched partner fields are parsed; missing ones stay null", () => {
  const o = parseSellersOverview({
    partners: [
      {
        id: "p1",
        status: "under_review",
        display_name: "Acme",
        country: "NO",
        created_at: "2026-11-01T00:00:00Z",
        updated_at: "2026-11-02T00:00:00Z",
        legal_business_name: "Acme AS",
        business_registration_number: "123456789",
        business_address: "Storgata 1",
        phone: "+4791234567",
        auth_user_id: "u1",
        email: "partner@example.com",
        email_verified: false,
      },
      { id: "p2", status: "approved", legal_business_name: "  " },
    ],
  });
  const [full, bare] = o.partners ?? [];
  assert.equal(full?.legalBusinessName, "Acme AS");
  assert.equal(full?.businessRegistrationNumber, "123456789");
  assert.equal(full?.businessAddress, "Storgata 1");
  assert.equal(full?.phone, "+4791234567");
  assert.equal(full?.authUserId, "u1");
  assert.equal(full?.email, "partner@example.com");
  assert.equal(full?.emailVerified, false);
  assert.equal(full?.updatedAt, "2026-11-02T00:00:00Z");
  assert.equal(bare?.legalBusinessName, null);
  assert.equal(bare?.email, null);
  assert.equal(bare?.emailVerified, null);
  assert.equal(bare?.authUserId, null);
});

test("overview: academy summary only when Core returns it", () => {
  const o = parseSellersOverview({ academy: { attempts_total: 10, attempts_passed: 7, certifications_active: 5 } });
  assert.equal(o.academy?.attemptsTotal, 10);
  assert.equal(o.academy?.attemptsFailed, null);
  assert.equal(o.academy?.certificationsActive, 5);
  assert.equal(o.certifiedPartners, null);
});

test("settlements: parses RPC rows and drops rows without id", () => {
  const rows = parseSettlementList({
    found: true,
    settlements: [
      { id: "s1", partner_id: "p1", period_month: "2026-10-01", status: "open", total_amount: "1200.50", currency: "NOK", line_count: 3 },
      { status: "open" },
    ],
  });
  assert.equal(rows?.length, 1);
  assert.equal(rows?.[0]?.totalAmount, 1200.5);
  assert.equal(parseSettlementList({ found: true }), null);
});

test("next settlement step follows the allowed forward path", () => {
  assert.equal(nextSettlementStep("open"), "approved");
  assert.equal(nextSettlementStep("approved"), "closed");
  assert.equal(nextSettlementStep("closed"), "paid");
  assert.equal(nextSettlementStep("paid"), null);
  assert.equal(nextSettlementStep("voided"), null);
});

test("status presentation: unknown codes get a safe kind, suggestions are valid statuses", () => {
  assert.equal(partnerStatusKind("approved"), "verified");
  assert.equal(partnerStatusKind("something_new"), "information");
  assert.equal(suggestedPartnerStatus("under_review"), "approved");
  assert.equal(suggestedPartnerStatus("approved"), "suspended");
  assert.equal(suggestedPartnerStatus("active"), "suspended");
});
