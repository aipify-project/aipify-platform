import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  audiencesAllowRetrieval,
  defaultAudiencesForWorkspace,
  parsePlatformKompisAudiences,
  PLATFORM_KOMPIS_AUDIENCES,
} from "./audiences";
import {
  buildModelChangeRecommendation,
  resolvePlatformKompisModelRoute,
} from "./model-routing";
import { resolvePlatformKompisPageContext } from "./page-context";
import { assertScopeIsolatesTenant, buildPlatformKompisScope } from "./scope";

test("audiences never default to all", () => {
  assert.deepEqual(defaultAudiencesForWorkspace("app"), ["app_customer"]);
  assert.deepEqual(defaultAudiencesForWorkspace("platform"), ["platform_admin"]);
  assert.equal(PLATFORM_KOMPIS_AUDIENCES.includes("public_aipify"), true);
  assert.deepEqual(parsePlatformKompisAudiences(["app_customer", "nope", "app_customer"]), [
    "app_customer",
  ]);
  assert.equal(
    audiencesAllowRetrieval(["platform_admin"], ["app_customer"]),
    false,
  );
  assert.equal(
    audiencesAllowRetrieval(["app_customer", "platform_admin"], ["app_customer"]),
    true,
  );
});

test("page context updates across platform panels", () => {
  const a = resolvePlatformKompisPageContext("/platform/kompis-ai");
  const b = resolvePlatformKompisPageContext("/platform/knowledge/evolution-center");
  const c = resolvePlatformKompisPageContext("/platform/customers");
  assert.equal(a.surface, "platform");
  assert.equal(b.surface, "platform");
  assert.equal(c.surface, "platform");
  assert.notEqual(a.pageId, b.pageId);
  assert.notEqual(b.pageId, c.pageId);
});

test("model routing uses approved Fast/Balanced/Advanced/Fallback classes", () => {
  assert.equal(resolvePlatformKompisModelRoute("faq_lookup").tier, "fast");
  assert.equal(resolvePlatformKompisModelRoute("guided_assistance").tier, "balanced");
  assert.equal(resolvePlatformKompisModelRoute("authorized_analysis").tier, "advanced");
  assert.equal(resolvePlatformKompisModelRoute("faq_lookup").providerFamily, "openai_compatible");
  const recommendation = buildModelChangeRecommendation();
  assert.equal(recommendation.ownerApprovalRequired, true);
  assert.equal(recommendation.currentRuntime.modelAlias, "gpt-4.1-mini");
  assert.equal(recommendation.recommendedTiers.balanced.candidateAlias, "gpt-5-mini");
});

test("tenant scope isolation fails closed", () => {
  const scope = buildPlatformKompisScope({
    workspace: "app",
    organizationId: "org-a",
    locale: "no",
  });
  assert.equal(assertScopeIsolatesTenant(scope, "org-a"), true);
  assert.equal(assertScopeIsolatesTenant(scope, "org-b"), false);
  assert.equal(scope.allowBedriftInternalKnowledge, false);
  assert.equal(scope.allowPrivateCustomerMemory, false);
});

test("knowledge evolution panel has timeout/error/retry contract", () => {
  const panel = readFileSync(
    join(process.cwd(), "components/platform/platform-knowledge-evolution/KnowledgeEvolutionCenterPanel.tsx"),
    "utf8",
  );
  assert.match(panel, /AbortController/);
  assert.match(panel, /AipifyLoader/);
  assert.match(panel, /labels\.retry/);
  assert.match(panel, /labels\.errorTitle/);
  assert.doesNotMatch(panel, /if \(!center\) \{\s*return <p className="p-6 text-sm text-red-600">\{labels\.loading\}/);
});
