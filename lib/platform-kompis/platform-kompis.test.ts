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

test("page context covers Academy learner and studio surfaces", () => {
  const academy = resolvePlatformKompisPageContext("/app/academy");
  const studio = resolvePlatformKompisPageContext("/app/academy/studio");
  const course = resolvePlatformKompisPageContext("/app/academy/courses/course-1");
  const platform = resolvePlatformKompisPageContext("/platform/academy");
  assert.equal(academy.pageId, "aipifyAcademy");
  assert.equal(studio.pageId, "academyStudio");
  assert.equal(course.pageId, "aipifyAcademyCourse");
  assert.equal(platform.pageId, "platformAcademyStudio");
});

test("page context covers app partners and sales surfaces", () => {
  const app = resolvePlatformKompisPageContext("/app/settings/billing");
  const partnersA = resolvePlatformKompisPageContext("/partners/leads");
  const partnersB = resolvePlatformKompisPageContext("/partners/academy");
  const sales = resolvePlatformKompisPageContext("/app/sales-partner");
  assert.equal(app.surface, "app");
  assert.equal(partnersA.surface, "partners");
  assert.equal(partnersB.surface, "partners");
  assert.notEqual(partnersA.pageId, partnersB.pageId);
  assert.equal(sales.surface, "sales_partner");
});

test("Buddy Business pages expose product and portal page context", () => {
  const employees = resolvePlatformKompisPageContext("/app/kompis-bedrift/employees");
  const knowledge = resolvePlatformKompisPageContext("/app/kompis-bedrift/knowledge");
  assert.equal(employees.productId, "kompisBedrift");
  assert.equal(employees.pageId, "kompisBedriftEmployees");
  assert.equal(knowledge.pageId, "kompisBedriftFaq");
  assert.notEqual(employees.pageId, "overview");
});

test("audience persistence enabled with commercial Core isolation", () => {
  const persistence = readFileSync(
    join(process.cwd(), "lib/platform-kompis/persistence.ts"),
    "utf8",
  );
  assert.match(persistence, /PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED = true/);
  assert.match(persistence, /Website Kompis public chain/);
  assert.match(persistence, /Kompis Bedrift/);
  assert.doesNotMatch(persistence, /20261941000000_platform_kompis_faq_audience_scope_v1/);
  const ask = readFileSync(join(process.cwd(), "lib/platform-kompis/ask.ts"), "utf8");
  assert.match(ask, /workspaceAllowsKecFaqEvidence/);
  assert.match(ask, /workspace === "platform" \|\| workspace === "support"/);
  assert.match(ask, /never merged into APP \/ Growth \/ Sales/);
  assert.match(ask, /createEmptyCompanionTenantContext/);
  assert.match(ask, /isAppWorkspace \? input\.supabase : undefined/);
  assert.match(ask, /Non-APP Platform Kompis shells must not enter APP companion tenant orchestration/);
  const panel = readFileSync(
    join(process.cwd(), "components/platform/platform-knowledge-evolution/KnowledgeEvolutionCenterPanel.tsx"),
    "utf8",
  );
  assert.match(panel, /PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED/);
  const candidate = readFileSync(
    join(
      process.cwd(),
      "supabase/migrations/candidates/20261204194500_platform_kompis_faq_audience_scope_v3_final.sql",
    ),
    "utf8",
  );
  assert.doesNotMatch(candidate, /create table if not exists public\.aipify_locale_registry/);
  assert.match(candidate, /_kel278_assert_publishable/);
  assert.match(candidate, /_platform_kompis_filter_knowledge_internal/);
  assert.doesNotMatch(candidate, /from \(values \('en'\), \('no'\), \('sv'\), \('da'\)\)/);
  assert.match(candidate, /revoke all on function public\._platform_kompis_filter_knowledge_internal/);
  assert.match(candidate, /to service_role/);
  assert.match(candidate, /v_security_changed/);
});

test("five workspace mounts are present in shells", () => {
  const platformLayout = readFileSync(join(process.cwd(), "app/platform/layout.tsx"), "utf8");
  const appLayout = readFileSync(join(process.cwd(), "app/app/layout.tsx"), "utf8");
  const partnersLayout = readFileSync(join(process.cwd(), "app/partners/layout.tsx"), "utf8");
  assert.match(platformLayout, /PlatformKompisAssistantMount/);
  assert.match(platformLayout, /platform_support/);
  assert.match(appLayout, /workspace="app"/);
  assert.match(partnersLayout, /growth_partner/);
  assert.match(partnersLayout, /merchant_sales_partner/);
  assert.doesNotMatch(appLayout, /CompanionShell/);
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
  assert.match(panel, /placeholderProductRefs/);
  assert.match(panel, /placeholderPanelRefs/);
  assert.doesNotMatch(panel, /if \(!center\) \{\s*return <p className="p-6 text-sm text-red-600">\{labels\.loading\}/);
});

test("actions route supplies authoritative locales on create", () => {
  const route = readFileSync(
    join(process.cwd(), "app/api/platform-knowledge-evolution/actions/route.ts"),
    "utf8",
  );
  assert.match(route, /listAuthoritativeEnabledLocalesForFaq/);
  assert.match(route, /withServerSuppliedLocales/);
  assert.match(route, /create_article/);
});

test("knowledge evolution API routes never return raw supabase error.message", () => {
  const paths = [
    "app/api/platform-knowledge-evolution/overview/route.ts",
    "app/api/platform-knowledge-evolution/actions/route.ts",
    "app/api/platform-knowledge-evolution/classification-queue/route.ts",
    "app/api/platform-knowledge-evolution/bulk/route.ts",
  ];
  for (const rel of paths) {
    const source = readFileSync(join(process.cwd(), rel), "utf8");
    assert.doesNotMatch(source, /error\.message/);
    assert.match(source, /knowledgeEvolutionRpcClientError/);
    assert.doesNotMatch(source, /Unauthorized/);
  }
});

test("assistant shell retains workspace-scoped chat session", () => {
  const shell = readFileSync(
    join(process.cwd(), "components/platform/platform-kompis/PlatformKompisAssistantShell.tsx"),
    "utf8",
  );
  assert.match(shell, /readPlatformKompisChatSession/);
  assert.match(shell, /writePlatformKompisChatSession/);
  assert.match(shell, /clearPlatformKompisChatSession/);
  assert.match(shell, /pageContext\.pageId/);
});
