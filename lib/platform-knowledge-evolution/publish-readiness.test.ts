import assert from "node:assert/strict";
import test from "node:test";
import { evaluatePublishReadiness } from "./publish-readiness";

test("blocks publish when audiences exist but classification is pending", () => {
    const result = evaluatePublishReadiness({
      workflow_status: "approved",
      audiences: ["public_aipify"],
      visibility_purposes: ["faq_display"],
      audience_classification_status: "pending_classification",
    });
    assert.equal(result.canPublish, false);
    assert.equal(result.classificationConfirmable, true);
    assert.ok(result.blockers.includes("classification_pending"));
    assert.ok(result.blockers.includes("missing_kompis_retrieval"));
});

test("allows publish when approved, classified, and purpose set", () => {
    const result = evaluatePublishReadiness({
      workflow_status: "approved",
      audiences: ["app_customer"],
      visibility_purposes: ["faq_display", "kompis_retrieval"],
      audience_classification_status: "classified",
    });
    assert.equal(result.canPublish, true);
    assert.equal(result.wouldRetrieveAfterPublish, true);
    assert.equal(result.kompisRetrievalEligible, false);
});

test("marks Kompis retrieval eligible only when published", () => {
    const result = evaluatePublishReadiness({
      workflow_status: "published",
      audiences: ["platform_admin"],
      visibility_purposes: ["kompis_retrieval"],
      audience_classification_status: "classified",
    });
    assert.equal(result.canPublish, true);
    assert.equal(result.kompisRetrievalEligible, true);
});

test("requires program_scope for merchant audience", () => {
    const result = evaluatePublishReadiness({
      workflow_status: "approved",
      audiences: ["merchant_sales_partner"],
      visibility_purposes: ["faq_display"],
      audience_classification_status: "classified",
      program_scope: null,
    });
    assert.equal(result.canPublish, false);
    assert.ok(result.blockers.includes("merchant_program_scope_required"));
});
