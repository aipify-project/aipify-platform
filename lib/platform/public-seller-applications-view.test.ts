import assert from "node:assert/strict";
import test from "node:test";
import {
  parsePublicSellerApplications,
  publicSellerApplicationMatchesQuery,
  publicSellerApplicationMatchesRef,
  publicSellerPartnerStatusKind,
} from "./public-seller-applications-view";

test("parses platform public seller applications without inventing rows", () => {
  const parsed = parsePublicSellerApplications({
    ok: true,
    total: 1,
    privacy_note: "Review metadata only.",
    applications: [
      {
        profile_id: "11111111-1111-4111-8111-111111111111",
        customer_number: "AIP-000099",
        full_name: "Example Applicant",
        company_name: "Example Company",
        email: "applicant@example.com",
        country: "NO",
        partner_status: "certification_required",
        certification_status: "pending",
        training_progress_pct: 0,
        created_at: "2026-12-18T12:00:00.000Z",
        application_reference: "AIP-000099",
      },
    ],
  });
  assert.ok(parsed);
  assert.equal(parsed.total, 1);
  assert.equal(parsed.applications[0]?.applicationReference, "AIP-000099");
  assert.equal(publicSellerPartnerStatusKind("certification_required"), "needs_attention");
  assert.equal(publicSellerApplicationMatchesRef(parsed.applications[0]!, "AIP-000099"), true);
  assert.equal(publicSellerApplicationMatchesRef(parsed.applications[0]!, "SEL-11111111"), true);
  assert.equal(publicSellerApplicationMatchesQuery(parsed.applications[0]!, "AIP-000099"), true);
  assert.equal(publicSellerApplicationMatchesQuery(parsed.applications[0]!, "SEL-11111111"), true);
});

test("falls back to the derived seller reference when customer number is missing", () => {
  const parsed = parsePublicSellerApplications({
    ok: true,
    applications: [
      {
        profile_id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
        partner_status: "pending",
      },
    ],
  });
  assert.equal(parsed?.applications[0]?.applicationReference, "SEL-AAAAAAAA");
});

test("rejects unsuccessful platform payloads", () => {
  assert.equal(parsePublicSellerApplications({ ok: false }), null);
  assert.equal(parsePublicSellerApplications(null), null);
});
