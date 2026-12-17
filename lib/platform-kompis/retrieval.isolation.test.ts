import assert from "node:assert/strict";
import test from "node:test";
import { buildPlatformKompisScope } from "./scope";
import {
  assertPublishAudiences,
  evaluateKompisKnowledgeEligibility,
  filterKompisKnowledgeForModelInput,
  type PlatformKompisKnowledgeArticle,
} from "./retrieval";

function article(
  overrides: Partial<PlatformKompisKnowledgeArticle> & { id: string },
): PlatformKompisKnowledgeArticle {
  return {
    workflow_status: "published",
    audiences: ["app_customer"],
    visibility_purposes: ["kompis_retrieval"],
    product_refs: [],
    panel_refs: [],
    program_scope: null,
    ...overrides,
  };
}

test("public Kompis only receives public_aipify published knowledge", () => {
  const scope = buildPlatformKompisScope({ workspace: "public", locale: "en" });
  const items = filterKompisKnowledgeForModelInput(
    [
      article({ id: "pub", audiences: ["public_aipify"] }),
      article({ id: "app", audiences: ["app_customer"] }),
      article({ id: "draft", audiences: ["public_aipify"], workflow_status: "draft" }),
    ],
    { scope },
  );
  assert.deepEqual(items.map((item) => item.id), ["pub"]);
});

test("APP only receives authorized APP knowledge", () => {
  const scope = buildPlatformKompisScope({
    workspace: "app",
    locale: "no",
    organizationId: "org-a",
  });
  const items = filterKompisKnowledgeForModelInput(
    [
      article({ id: "app", audiences: ["app_customer"] }),
      article({ id: "platform", audiences: ["platform_admin"] }),
      article({ id: "partner", audiences: ["growth_partner"] }),
    ],
    { scope },
  );
  assert.deepEqual(items.map((item) => item.id), ["app"]);
});

test("Growth Partners cannot see merchant or platform admin knowledge", () => {
  const scope = buildPlatformKompisScope({
    workspace: "growth_partner",
    locale: "en",
    programScopeId: "growth-user-1",
  });
  const items = filterKompisKnowledgeForModelInput(
    [
      article({ id: "growth", audiences: ["growth_partner"] }),
      article({ id: "merchant", audiences: ["merchant_sales_partner"] }),
      article({ id: "admin", audiences: ["platform_admin"], visibility_purposes: ["kompis_retrieval", "internal_only"] }),
    ],
    { scope },
  );
  assert.deepEqual(items.map((item) => item.id), ["growth"]);
});

test("Merchant Sales Partner cannot see other program_scope or Growth data", () => {
  const scope = buildPlatformKompisScope({
    workspace: "merchant_sales_partner",
    locale: "en",
    programScopeId: "merchant-a",
  });
  const items = filterKompisKnowledgeForModelInput(
    [
      article({
        id: "own",
        audiences: ["merchant_sales_partner"],
        program_scope: "merchant-a",
      }),
      article({
        id: "other-merchant",
        audiences: ["merchant_sales_partner"],
        program_scope: "merchant-b",
      }),
      article({ id: "growth", audiences: ["growth_partner"] }),
    ],
    { scope },
  );
  assert.deepEqual(items.map((item) => item.id), ["own"]);
});

test("Platform Support does not receive platform_admin or internal_only knowledge", () => {
  const scope = buildPlatformKompisScope({
    workspace: "support",
    locale: "en",
    isPlatformOperator: true,
  });
  assert.equal(scope.allowCrossTenantAggregates, false);
  const deniedInternal = evaluateKompisKnowledgeEligibility(
    article({
      id: "internal",
      audiences: ["platform_support", "platform_admin"],
      visibility_purposes: ["kompis_retrieval", "internal_only"],
    }),
    { scope },
  );
  assert.equal(deniedInternal.allowed, false);
  if (!deniedInternal.allowed) assert.equal(deniedInternal.reason, "internal_only");

  const allowedSupport = evaluateKompisKnowledgeEligibility(
    article({ id: "support", audiences: ["platform_support"] }),
    { scope },
  );
  assert.equal(allowedSupport.allowed, true);
});

test("draft and archived articles are never used for model input", () => {
  const scope = buildPlatformKompisScope({ workspace: "platform", locale: "en", isPlatformOperator: true });
  const items = filterKompisKnowledgeForModelInput(
    [
      article({ id: "live", audiences: ["platform_admin"] }),
      article({ id: "draft", audiences: ["platform_admin"], workflow_status: "draft" }),
      article({ id: "archived", audiences: ["platform_admin"], workflow_status: "archived" }),
      article({ id: "approved-only", audiences: ["platform_admin"], workflow_status: "approved" }),
    ],
    { scope },
  );
  assert.deepEqual(items.map((item) => item.id), ["live"]);
});

test("platform_admin Evolution knowledge never enters public or APP model input", () => {
  const platformArticle = article({ id: "plat", audiences: ["platform_admin"] });
  for (const workspace of ["public", "app"] as const) {
    const scope = buildPlatformKompisScope({
      workspace,
      locale: "en",
      organizationId: workspace === "app" ? "org-a" : undefined,
    });
    const items = filterKompisKnowledgeForModelInput([platformArticle], { scope });
    assert.deepEqual(items, []);
  }
});

test("empty audiences rejected for publish and retrieval", () => {
  assert.equal(assertPublishAudiences([]).ok, false);
  const scope = buildPlatformKompisScope({ workspace: "app", locale: "en" });
  const result = evaluateKompisKnowledgeEligibility(
    article({ id: "empty", audiences: [] }),
    { scope },
  );
  assert.equal(result.allowed, false);
  if (!result.allowed) assert.equal(result.reason, "empty_audiences");
});

test("product and panel refs are enforced before model input", () => {
  const scope = buildPlatformKompisScope({ workspace: "app", locale: "en" });
  const denied = evaluateKompisKnowledgeEligibility(
    article({ id: "prod", audiences: ["app_customer"], product_refs: ["kompis_bedrift"] }),
    { scope, allowedProductRefs: ["website_kompis"] },
  );
  assert.equal(denied.allowed, false);
  const allowed = evaluateKompisKnowledgeEligibility(
    article({ id: "prod-ok", audiences: ["app_customer"], product_refs: ["website_kompis"] }),
    { scope, allowedProductRefs: ["website_kompis"] },
  );
  assert.equal(allowed.allowed, true);
});

test("faq_display alone does not grant Kompis retrieval", () => {
  const scope = buildPlatformKompisScope({ workspace: "app", locale: "en" });
  const result = evaluateKompisKnowledgeEligibility(
    article({
      id: "faq-only",
      audiences: ["app_customer"],
      visibility_purposes: ["faq_display"],
    }),
    { scope },
  );
  assert.equal(result.allowed, false);
  if (!result.allowed) assert.equal(result.reason, "missing_kompis_retrieval_purpose");
});

test("internal_only cannot leak to support or app via eligibility filter", () => {
  for (const workspace of ["app", "support", "growth_partner", "merchant_sales_partner"] as const) {
    const scope = buildPlatformKompisScope({
      workspace,
      locale: "en",
      isPlatformOperator: workspace === "support",
      programScopeId: workspace === "merchant_sales_partner" ? "m1" : null,
    });
    const result = evaluateKompisKnowledgeEligibility(
      article({
        id: `leak-${workspace}`,
        audiences: ["app_customer", "platform_support", "growth_partner", "merchant_sales_partner"],
        visibility_purposes: ["kompis_retrieval", "internal_only"],
      }),
      { scope },
    );
    assert.equal(result.allowed, false);
    if (!result.allowed) assert.equal(result.reason, "internal_only");
  }
});
