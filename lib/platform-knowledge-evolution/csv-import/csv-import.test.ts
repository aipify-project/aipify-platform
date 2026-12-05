import assert from "node:assert/strict";
import test from "node:test";
import {
  INTERNAL_IDENTITY_GATES,
  assertBulkPublicationAllowed,
  assertDraftCannotEnterRetrieval,
  buildCsvImportOwnership,
  evaluateCustomerInstallKnowledgeLeak,
  isBulkKnowledgePublicationEnabled,
  rejectClientOwnershipOverrides,
} from "./distribution";
import {
  buildDraftCreatePayloadsFromPlans,
  previewKnowledgeCsvBatch,
} from "./import-draft";
import { parseKnowledgeCsvBytes } from "./parse";
import { planKnowledgeCsvImport } from "./plan";
import { buildKnowledgeCsvTemplate } from "./template";
import {
  PLATFORM_KNOWLEDGE_CSV_MULTI_VALUE_DELIMITER,
  PLATFORM_KNOWLEDGE_FAQ_CSV_HEADERS,
} from "./schema";

function encoder(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

test("CSV template includes contract headers and skips example on import", () => {
  const template = buildKnowledgeCsvTemplate("faq");
  for (const header of PLATFORM_KNOWLEDGE_FAQ_CSV_HEADERS) {
    assert.match(template, new RegExp(header));
  }
  assert.match(template, /example-faq-onboarding/);
  const bytes = encoder(template);
  const parsed = parseKnowledgeCsvBytes(bytes);
  assert.ok(!("error" in parsed));
  if ("error" in parsed) return;
  const plan = planKnowledgeCsvImport({
    kind: "faq",
    fileName: "template.csv",
    table: parsed.table,
  });
  assert.equal(plan.summary.exampleSkipped, 1);
  assert.equal(plan.summary.ready, 0);
});

test("UTF-8 Nordic multiline semicolon CSV preview validates without writes", () => {
  const csv = [
    PLATFORM_KNOWLEDGE_FAQ_CSV_HEADERS.join(";"),
    [
      "faq-no-1",
      "no",
      "platform_admin",
      "support",
      "",
      "",
      "install",
      '"Hvordan åpner jeg\narbeidsområdet?"',
      '"Åpne APP og velg Kommandosenter.\nNeste steg: bekreft installasjon."',
      "/app/command-center",
      "pack-a",
    ].join(";"),
    [
      "faq-bad",
      "xx",
      "everyone",
      "not-a-category",
      "",
      "",
      "",
      "",
      "",
      "javascript:alert(1)",
      "",
    ].join(";"),
  ].join("\n");

  const preview = previewKnowledgeCsvBatch({
    kind: "faq",
    files: [{ fileName: "no.csv", bytes: encoder(csv) }],
  });
  assert.equal(preview.ownership.workflowStatus, "draft");
  assert.equal(preview.ownership.autoPublish, false);
  assert.equal(preview.ownership.distributionChannels.length, 0);
  assert.equal(preview.bulkPublicationEnabled, false);
  assert.equal(preview.totals.ready, 1);
  assert.equal(preview.totals.invalid, 1);
  assert.ok(preview.plans[0]?.rows.some((row) => row.locale === "no"));
});

test("pipe multi-value audiences and duplicate external_id stay draft-only", () => {
  const audiences = ["platform_admin", "platform_support"].join(
    PLATFORM_KNOWLEDGE_CSV_MULTI_VALUE_DELIMITER,
  );
  const header = PLATFORM_KNOWLEDGE_FAQ_CSV_HEADERS.join(",");
  const row = (externalId: string) =>
    [
      externalId,
      "en",
      audiences,
      "onboarding",
      "first-login",
      "",
      "install",
      "How do I start?",
      "Open the APP home.",
      "/app",
      "src",
    ].join(",");
  const csv = [header, row("same-id"), row("same-id")].join("\n");
  const preview = previewKnowledgeCsvBatch({
    kind: "faq",
    files: [{ fileName: "dup.csv", bytes: encoder(csv) }],
  });
  assert.equal(preview.totals.ready, 1);
  assert.equal(preview.totals.duplicates, 1);
  const payloads = buildDraftCreatePayloadsFromPlans(preview.plans);
  assert.equal(payloads.length, 1);
  assert.equal(payloads[0]?.workflow_status_forced, "draft");
  assert.equal(payloads[0]?.ownership_scope_server, "aipify_internal");
  assert.deepEqual(payloads[0]?.visibility_purposes, ["faq_display"]);
});

test("client tenant/install overrides are rejected", () => {
  const denied = rejectClientOwnershipOverrides({
    installation_id: "cust-install",
  });
  assert.equal(denied.ok, false);
  const preview = previewKnowledgeCsvBatch({
    kind: "faq",
    files: [],
    clientBody: { company_id: "other-tenant" },
  });
  assert.ok(preview.errors.some((error) => error.code.includes("client_override")));
});

test("KNOWLEDGE_DISTRIBUTION_VERIFIED: drafts never enter customer retrieval", () => {
  assert.equal(INTERNAL_IDENTITY_GATES.KNOWLEDGE_DISTRIBUTION_VERIFIED, "PASS");
  assert.notEqual(INTERNAL_IDENTITY_GATES.AUTHENTICATED_ACTOR_E2E, "PASS");
  assert.equal(isBulkKnowledgePublicationEnabled(), false);
  assert.equal(assertBulkPublicationAllowed().ok, false);

  const draft = {
    id: "csv-draft-1",
    workflow_status: "draft",
    audiences: ["app_customer", "public_aipify"],
    visibility_purposes: ["faq_display", "kompis_retrieval"],
    product_refs: ["website_kompis", "kompis_bedrift"],
    panel_refs: ["install"],
    program_scope: null,
  };
  assert.equal(assertDraftCannotEnterRetrieval(draft), true);

  const leakWeb = evaluateCustomerInstallKnowledgeLeak(
    { ...draft, workflow_status: "published" },
    "customer_website_kompis",
  );
  assert.equal(leakWeb.allowed, false);
  const leakBedrift = evaluateCustomerInstallKnowledgeLeak(
    { ...draft, workflow_status: "published" },
    "customer_kompis_bedrift",
  );
  assert.equal(leakBedrift.allowed, false);

  const ownership = buildCsvImportOwnership();
  assert.equal(ownership.allowCustomerInstallLeak, false);
  assert.deepEqual(ownership.distributionChannels, []);
});

test("missing category_key stays invalid and never invents General", () => {
  const header = PLATFORM_KNOWLEDGE_FAQ_CSV_HEADERS.join(",");
  const row = [
    "owner-qa-missing-cat",
    "en",
    "platform_admin",
    "",
    "",
    "",
    "",
    "Question without category?",
    "Answer body.",
    "/app",
    "src",
  ].join(",");
  const parsed = parseKnowledgeCsvBytes(encoder([header, row].join("\n")));
  assert.ok(!("error" in parsed));
  if ("error" in parsed) return;
  const plan = planKnowledgeCsvImport({
    kind: "faq",
    fileName: "missing-cat.csv",
    table: parsed.table,
  });
  assert.equal(plan.summary.invalid, 1);
  assert.equal(plan.summary.ready, 0);
  const planned = plan.rows[0];
  assert.equal(planned?.categoryKey, "");
  assert.ok(planned?.issues.some((issue) => issue.code === "required"));
  assert.notEqual(planned?.categoryKey, "general");
});

test("BOM + quoted comma CSV parses", () => {
  const csv =
    "\uFEFFexternal_id,locale,audience_keys,category_key,subcategory_key,product_keys,panel_keys,question,answer,canonical_url,source_ref\n" +
    'id1,en,platform_admin,general,,,"","""Quoted, question""","""Answer, with comma""",/app,ref\n';
  const parsed = parseKnowledgeCsvBytes(encoder(csv));
  assert.ok(!("error" in parsed));
  if ("error" in parsed) return;
  assert.equal(parsed.table.delimiter, ",");
  assert.equal(parsed.table.rows[0]?.[7], '"Quoted, question"');
});
