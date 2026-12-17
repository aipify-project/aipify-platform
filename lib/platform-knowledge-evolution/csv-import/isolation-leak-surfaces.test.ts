import assert from "node:assert/strict";
import test from "node:test";
import {
  assertBulkPublicationAllowed,
  assertDraftCannotEnterRetrieval,
  evaluateCustomerInstallKnowledgeLeak,
  INTERNAL_IDENTITY_GATES,
  STAGING_INTERNAL_IDENTITY_GATES,
  isBulkKnowledgePublicationEnabled,
  PLATFORM_KNOWLEDGE_OWNERSHIP_SCOPE,
  rejectClientOwnershipOverrides,
} from "./distribution";
import { buildDraftCreatePayloadsFromPlans, previewKnowledgeCsvBatch } from "./import-draft";
import { buildKnowledgeCsvTemplate } from "./template";
import { PLATFORM_KOMPIS_AUDIENCES } from "@/lib/platform-kompis/audiences";

const encoder = (value: string) => new TextEncoder().encode(value);

test("bulk publication remains fail-closed on Production default (Staging YES does not flip Production)", () => {
  assert.equal(STAGING_INTERNAL_IDENTITY_GATES.INTERNAL_LICENSE_VERIFIED, "PASS");
  assert.equal(STAGING_INTERNAL_IDENTITY_GATES.INSTALLATION_ISOLATION_VERIFIED, "PASS");
  assert.equal(STAGING_INTERNAL_IDENTITY_GATES.AUTHENTICATED_ACTOR_E2E, "PASS");
  assert.equal(INTERNAL_IDENTITY_GATES.INTERNAL_LICENSE_VERIFIED, "PASS");
  assert.equal(INTERNAL_IDENTITY_GATES.INSTALLATION_ISOLATION_VERIFIED, "PASS");
  assert.equal(INTERNAL_IDENTITY_GATES.KNOWLEDGE_DISTRIBUTION_VERIFIED, "PASS");
  // Snapshot default stays MISSING; live enablement is Staging-URL / env gated.
  assert.equal(INTERNAL_IDENTITY_GATES.AUTHENTICATED_ACTOR_E2E, "MISSING");
  assert.equal(isBulkKnowledgePublicationEnabled(), false);
  assert.equal(assertBulkPublicationAllowed().ok, false);
});

test("imported FAQ/articles stay draft with aipify_internal ownership — no customer install leak", () => {
  const template = buildKnowledgeCsvTemplate("faq");
  const preview = previewKnowledgeCsvBatch({
    kind: "faq",
    files: [{ fileName: "template.csv", bytes: encoder(template) }],
  });
  // Example rows are skipped; empty ready set is OK — ownership contract still holds.
  assert.equal(preview.ownership.ownershipScope, PLATFORM_KNOWLEDGE_OWNERSHIP_SCOPE);
  assert.equal(preview.ownership.workflowStatus, "draft");
  assert.equal(preview.ownership.autoPublish, false);
  assert.equal(preview.bulkPublicationEnabled, false);

  // Single authorized audience — multi-audience pipes remain covered in csv-import.test.ts.
  const audiences = "platform_admin";
  const header =
    "external_id,locale,audience_keys,category_key,subcategory_key,product_keys,panel_keys,question,answer,canonical_url,source_ref";
  const row = [
    "iso-leak-1",
    "en",
    audiences,
    "support",
    "",
    "",
    "install",
    "Internal FAQ leak probe?",
    "Must never reach customer Website Kompis retrieval.",
    "/platform/knowledge",
    "isolation-probe",
  ].join(",");
  const live = previewKnowledgeCsvBatch({
    kind: "faq",
    files: [{ fileName: "leak.csv", bytes: encoder(`${header}\n${row}\n`) }],
  });
  assert.equal(live.totals.ready, 1);
  const payloads = buildDraftCreatePayloadsFromPlans(live.plans);
  assert.equal(payloads[0]?.ownership_scope_server, "aipify_internal");
  assert.equal(payloads[0]?.workflow_status_forced, "draft");
  assert.deepEqual(payloads[0]?.visibility_purposes, ["faq_display"]);

  const asRetrievalCandidate = {
    id: "iso-leak-1",
    workflow_status: "draft",
    audiences: [...PLATFORM_KOMPIS_AUDIENCES],
    visibility_purposes: ["faq_display", "kompis_retrieval"],
    product_refs: ["website_kompis", "kompis_bedrift"],
    panel_refs: ["install"],
    program_scope: null,
  };
  assert.equal(assertDraftCannotEnterRetrieval(asRetrievalCandidate), true);
  assert.equal(
    evaluateCustomerInstallKnowledgeLeak(
      { ...asRetrievalCandidate, workflow_status: "published" },
      "customer_website_kompis",
    ).allowed,
    false,
  );
  assert.equal(
    evaluateCustomerInstallKnowledgeLeak(
      { ...asRetrievalCandidate, workflow_status: "published" },
      "customer_kompis_bedrift",
    ).allowed,
    false,
  );
});

test("embeddings/indexes/caches/learning overrides cannot be client-injected on import", () => {
  for (const key of [
    "embedding_id",
    "embeddings",
    "index_id",
    "search_index",
    "cache_key",
    "cache_keys",
    "learning_memory_id",
    "learning_payload",
    "tenant_id",
    "installation_id",
    "ownership_scope",
    "auto_publish",
  ]) {
    const denied = rejectClientOwnershipOverrides({ [key]: "injected" });
    assert.equal(denied.ok, false, key);
  }
});
