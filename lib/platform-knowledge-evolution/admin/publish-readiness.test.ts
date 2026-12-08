import assert from "node:assert/strict";
import test from "node:test";
import { evaluateKnowledgePublishReadiness } from "./publish-readiness";

test("publish readiness requires approved + audiences + visibility purpose", () => {
  assert.equal(
    evaluateKnowledgePublishReadiness({
      workflowStatus: "draft",
      audiences: ["platform_admin"],
      visibilityPurposes: ["faq_display"],
    }).ok,
    false,
  );
  assert.equal(
    evaluateKnowledgePublishReadiness({
      workflowStatus: "approved",
      audiences: [],
      visibilityPurposes: ["faq_display"],
    }).ok,
    false,
  );
  assert.equal(
    evaluateKnowledgePublishReadiness({
      workflowStatus: "approved",
      audiences: ["platform_admin"],
      visibilityPurposes: [],
    }).ok,
    false,
  );
  assert.equal(
    evaluateKnowledgePublishReadiness({
      workflowStatus: "approved",
      audiences: ["platform_admin"],
      visibilityPurposes: ["kompis_retrieval"],
    }).ok,
    true,
  );
});
