import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  composeFaqMockAnswer,
  mapFilterPayloadToArticles,
  toFaqEvidence,
} from "./faq-ask-integration";
import { applyServerKompisKnowledgeFilter } from "./retrieval-boundary";
import { buildPlatformKompisScope } from "./scope";

test("map + filter excludes unauthorized FAQ before model input", () => {
  const articles = mapFilterPayloadToArticles([
    {
      id: "ok",
      audiences: ["app_customer"],
      visibility_purposes: ["kompis_retrieval"],
      product_refs: [],
      panel_refs: [],
      title: "Allowed FAQ",
      summary: "Visible to APP",
    },
    {
      id: "blocked-audience",
      audiences: ["platform_admin"],
      visibility_purposes: ["kompis_retrieval"],
      product_refs: [],
      panel_refs: [],
      title: "Platform only",
      summary: "Should not enter APP model input",
    },
    {
      id: "blocked-purpose",
      audiences: ["app_customer"],
      visibility_purposes: ["faq_display"],
      product_refs: [],
      panel_refs: [],
      title: "Display only",
      summary: "Missing kompis_retrieval",
    },
  ]);
  const withStatus = articles.map((row) => ({ ...row, workflow_status: "published" as const }));
  const scope = buildPlatformKompisScope({
    workspace: "app",
    organizationId: "org-a",
    locale: "en",
  });
  const filtered = applyServerKompisKnowledgeFilter(withStatus, scope);
  assert.deepEqual(
    filtered.map((row) => row.id),
    ["ok"],
  );
  const evidence = toFaqEvidence(filtered);
  assert.equal(evidence.length, 1);
  assert.match(composeFaqMockAnswer(evidence, "unknown"), /Allowed FAQ/);
  assert.equal(composeFaqMockAnswer([], "unknown"), "unknown");
});

test("ask path wires FAQ evidence loader and keeps gpt-4.1-mini recommendation", () => {
  const askSource = readFileSync(join(process.cwd(), "lib/platform-kompis/ask.ts"), "utf8");
  assert.match(askSource, /loadAuthorizedFaqEvidenceForAsk/);
  assert.match(askSource, /composeFaqMockAnswer/);
  assert.match(askSource, /forceFaqPersistence/);
  assert.match(askSource, /workspaceAllowsKecFaqEvidence/);
  const routing = readFileSync(join(process.cwd(), "lib/platform-kompis/model-routing.ts"), "utf8");
  assert.match(routing, /gpt-4\.1-mini/);
});

test("commercial workspaces are excluded from KEC FAQ evidence", () => {
  const askSource = readFileSync(join(process.cwd(), "lib/platform-kompis/ask.ts"), "utf8");
  assert.match(askSource, /workspaceAllowsKecFaqEvidence/);
  assert.match(
    askSource,
    /return workspace === "platform" \|\| workspace === "support";/,
  );
  assert.match(askSource, /workspaceAllowsKecFaqEvidence\(input\.scope\.workspace\)/);
});
