import assert from "node:assert/strict";
import test from "node:test";
import {
  PLATFORM_KOMPIS_AUDIENCES,
  defaultAudiencesForWorkspace,
  audiencesAllowRetrieval,
} from "./audiences";
import { buildPlatformKompisScope } from "./scope";
import {
  filterKompisKnowledgeForModelInput,
  type PlatformKompisKnowledgeArticle,
} from "./retrieval";

const SIX = [
  "public_aipify",
  "platform_admin",
  "app_customer",
  "growth_partner",
  "merchant_sales_partner",
  "platform_support",
] as const;

test("exactly six Platform Kompis audiences are registered", () => {
  assert.deepEqual([...PLATFORM_KOMPIS_AUDIENCES].sort(), [...SIX].sort());
  assert.equal(PLATFORM_KOMPIS_AUDIENCES.length, 6);
});

test("each workspace maps to exactly one default audience (never all)", () => {
  assert.deepEqual(defaultAudiencesForWorkspace("public"), ["public_aipify"]);
  assert.deepEqual(defaultAudiencesForWorkspace("platform"), ["platform_admin"]);
  assert.deepEqual(defaultAudiencesForWorkspace("app"), ["app_customer"]);
  assert.deepEqual(defaultAudiencesForWorkspace("growth_partner"), ["growth_partner"]);
  assert.deepEqual(defaultAudiencesForWorkspace("merchant_sales_partner"), [
    "merchant_sales_partner",
  ]);
  assert.deepEqual(defaultAudiencesForWorkspace("support"), ["platform_support"]);
});

test("six audiences isolate retrieval — no cross-audience leak", () => {
  const articles: PlatformKompisKnowledgeArticle[] = SIX.map((audience) => ({
    id: audience,
    workflow_status: "published",
    audiences: [audience],
    visibility_purposes: ["kompis_retrieval"],
    product_refs: [],
    panel_refs: [],
    program_scope: audience === "merchant_sales_partner" ? "merchant-scope-a" : null,
  }));

  const cases = [
    { workspace: "public" as const, expect: ["public_aipify"] },
    { workspace: "platform" as const, expect: ["platform_admin"] },
    { workspace: "app" as const, expect: ["app_customer"], organizationId: "org-a" },
    {
      workspace: "growth_partner" as const,
      expect: ["growth_partner"],
      programScopeId: "growth-1",
    },
    {
      workspace: "merchant_sales_partner" as const,
      expect: ["merchant_sales_partner"],
      programScopeId: "merchant-scope-a",
    },
    { workspace: "support" as const, expect: ["platform_support"] },
  ];

  for (const item of cases) {
    const scope = buildPlatformKompisScope({
      workspace: item.workspace,
      locale: "en",
      organizationId: item.organizationId,
      programScopeId: item.programScopeId,
    });
    const ids = filterKompisKnowledgeForModelInput(articles, { scope }).map((row) => row.id);
    assert.deepEqual(ids, item.expect, item.workspace);
  }
});

test("empty audiences fail closed", () => {
  assert.equal(audiencesAllowRetrieval([], ["platform_admin"]), false);
  assert.equal(audiencesAllowRetrieval(["platform_admin"], []), false);
});
