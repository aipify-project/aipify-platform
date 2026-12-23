import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

const messageRoutes = [
  "app/api/app/sales-partner/messages/route.ts",
  "app/api/app-portal/tenant-seller-messages/route.ts",
];
for (const rel of messageRoutes) {
  const source = read(rel);
  assert.doesNotMatch(source, /Unauthorized/, rel);
  assert.match(source, /error: "unauthorized"/, rel);
  assert.match(source, /error_code: "unauthorized"/, rel);
  assert.match(source, /tenantSellerMessageErrorKey\("unauthorized"\)/, rel);
}

const knowledgeRoutes = [
  "app/api/platform-knowledge-evolution/overview/route.ts",
  "app/api/platform-knowledge-evolution/actions/route.ts",
  "app/api/platform-knowledge-evolution/locales/route.ts",
  "app/api/platform-knowledge-evolution/admin-list/route.ts",
  "app/api/platform-knowledge-evolution/classification-queue/route.ts",
  "app/api/platform-knowledge-evolution/categories/route.ts",
  "app/api/platform-knowledge-evolution/bulk/route.ts",
  "app/api/platform-knowledge-evolution/csv-export/route.ts",
  "app/api/platform-knowledge-evolution/csv-import/template/route.ts",
  "app/api/platform-knowledge-evolution/csv-import/preview/route.ts",
  "app/api/platform-knowledge-evolution/csv-import/import/route.ts",
  "app/api/platform-knowledge-evolution/translation/start/route.ts",
  "app/api/platform-knowledge-evolution/translation/plan/route.ts",
  "app/api/platform-knowledge-evolution/translation/jobs/route.ts",
  "app/api/aipify/aipify-hosts/knowledge/search/route.ts",
  "app/api/aipify/aipify-hosts/knowledge/dashboard/route.ts",
  "app/api/aipify/aipify-hosts/knowledge/card/route.ts",
  "app/api/aipify/aipify-hosts/knowledge/article/route.ts",
  "app/api/aipify/aipify-hosts/knowledge/action/route.ts",
];
for (const rel of knowledgeRoutes) {
  const source = read(rel);
  assert.doesNotMatch(source, /Unauthorized/, rel);
  assert.doesNotMatch(source, /Forbidden/, rel);
  assert.doesNotMatch(source, /error\.message/, rel);
  assert.match(source, /unauthorized/, rel);
}

const selfSupportRoutes = [
  "app/api/self-support/ask/route.ts",
  "app/api/self-support/conversations/route.ts",
  "app/api/self-support/feedback/route.ts",
  "app/api/self-support/[id]/[action]/route.ts",
];
for (const rel of selfSupportRoutes) {
  const source = read(rel);
  assert.doesNotMatch(source, /Unauthorized/, rel);
  assert.doesNotMatch(source, /error\.message/, rel);
  assert.doesNotMatch(source, /Failed to/, rel);
  assert.match(source, /error_code: "unauthorized"/, rel);
}

const intakeRoutes = [
  "app/api/certified-sales-partner/support-intake/route.ts",
  "app/api/sales-partner/support-intake/route.ts",
];
for (const rel of intakeRoutes) {
  const source = read(rel);
  assert.doesNotMatch(source, /Unauthorized/, rel);
  assert.match(source, /error: "unauthorized"/, rel);
  assert.match(source, /code: "unauthorized"/, rel);
}

const localesRoute = read("app/api/platform-knowledge-evolution/locales/route.ts");
assert.match(localesRoute, /loadAuthoritativeActiveLocales/);
assert.match(localesRoute, /dynamic_catalog: loaded\.dynamicCatalog/);
assert.match(localesRoute, /error: "forbidden"/);

const remainingKnowledgeRoutes = [
  "app/api/knowledge-fabric-center/center/route.ts",
  "app/api/knowledge-fabric-center/advisor/route.ts",
  "app/api/app/knowledge-network-operations/route.ts",
  "app/api/app/knowledge-network-operations/mobile/route.ts",
  "app/api/app/knowledge-network-operations/action/route.ts",
  "app/api/app/knowledge-graph-operations/route.ts",
  "app/api/app/knowledge-graph-operations/search/route.ts",
  "app/api/app/knowledge-graph-operations/my/route.ts",
  "app/api/app/knowledge-graph-operations/action/route.ts",
  "app/api/assistant/knowledge-context/route.ts",
  "app/api/assistant/knowledge-graph-context/route.ts",
  "app/api/assistant/knowledge-network-advisor-context/route.ts",
  "app/api/academy-studio/languages/route.ts",
  "app/api/website-kompis/faq/route.ts",
  "app/api/website-kompis/faq/public-safe/route.ts",
  "app/api/website-kompis/faq/match-ids/route.ts",
  "app/api/website-kompis/faq/locale-version/route.ts",
  "app/api/website-kompis/faq/locale-link/route.ts",
  "app/api/website-kompis/faq/[id]/visibility/route.ts",
  "app/api/website-kompis/faq/[id]/publish/route.ts",
  "app/api/website-kompis/faq/[id]/unpublish/route.ts",
  "app/api/website-kompis/faq/[id]/archive/route.ts",
  "app/api/website-kompis/faq/[id]/restore/route.ts",
  "app/api/website-kompis/sites/route.ts",
  "app/api/website-kompis/feedback/route.ts",
  "app/api/website-kompis/feedback/disposition/bulk/route.ts",
  "app/api/website-kompis/feedback/[id]/disposition/route.ts",
  "app/api/aipify/business-pack-knowledge-engine/center/route.ts",
  "app/api/aipify/business-pack-knowledge-engine/dashboard/route.ts",
  "app/api/aipify/business-pack-knowledge-engine/card/route.ts",
  "app/api/aipify/business-pack-knowledge-engine/action/route.ts",
  "app/api/aipify/business-pack-language-engine/center/route.ts",
  "app/api/aipify/business-pack-language-engine/dashboard/route.ts",
  "app/api/aipify/business-pack-language-engine/card/route.ts",
  "app/api/aipify/business-pack-language-engine/action/route.ts",
  "app/api/aipify/global-knowledge-exchange-engine/contribution/route.ts",
  "app/api/aipify/digital-twin/route-knowledge/route.ts",
  "app/api/super-portal/language-administration/route.ts",
  "app/api/app/domains/website-kompis/route.ts",
  "app/api/app/domains/route.ts",
  "app/api/app/domains/action/route.ts",
  "app/api/app/kompis/workspace/route.ts",
  "app/api/app/kompis/conversations/route.ts",
  "app/api/app/kompis/conversations/[id]/route.ts",
  "app/api/app/kompis/conversations/[id]/runs/route.ts",
  "app/api/app/kompis/website/route.ts",
  "app/api/app/kompis/tools/route.ts",
  "app/api/app/kompis/provider-status/route.ts",
  "app/api/app/kompis/runs/[id]/route.ts",
  "app/api/app/kompis/runs/[id]/approve/route.ts",
  "app/api/app/kompis/runs/[id]/execute/route.ts",
  "app/api/app/kompis/runs/[id]/reject/route.ts",
  "app/api/app/website-kompis/provision/route.ts",
  "app/api/platform-portal/customers/[id]/website-kompis/route.ts",
  "app/api/platform-portal/customers/[id]/domains/route.ts",
  "app/api/platform-portal/customers/[id]/installations/route.ts",
  "app/api/platform-portal/customers/[id]/domain-installation/route.ts",
  "app/api/platform-portal/customers/[id]/kompis-bedrift/route.ts",
  "app/api/platform-portal/customers/[id]/app-kompis-delivery/route.ts",
  "app/api/platform-portal/customers/[id]/app-kompis-delivery/reconcile/route.ts",
  "app/api/platform-portal/kompis-ai-status/route.ts",
  "app/api/platform-portal/kompis-ai-status/check/route.ts",
  "app/api/platform-kompis-knowledge-video/authorized/route.ts",
  "app/api/platform-kompis-knowledge-video/signed-playback/route.ts",
  "app/api/platform-kompis-knowledge-video/audit/route.ts",
  "app/api/platform-kompis-knowledge-video/actions/route.ts",
  "app/api/platform-kompis-knowledge-video/list/route.ts",
  "app/api/platform-kompis-knowledge-video/upload-intent/route.ts",
  "app/api/dashboard/domains/route.ts",
  "app/api/partner/communications/route.ts",
  "app/api/partner/communications/process/route.ts",
  "app/api/app/website/route.ts",
  "app/api/app/website/pages/route.ts",
  "app/api/app/website/versions/route.ts",
  "app/api/app/website/runtime/route.ts",
  "app/api/app/website/preview/route.ts",
  "app/api/app/website/candidates/route.ts",
  "app/api/app/website/publish/route.ts",
  "app/api/app/website/publish/status/route.ts",
  "app/api/app/website/rollback/route.ts",
  "app/api/app/website/rollback/preview/route.ts",
  "app/api/app/website/reconcile/route.ts",
  "app/api/app/website/page-studio/route.ts",
  "app/api/app/website/page-studio/generate/route.ts",
  "app/api/app/website/page-studio/candidate/route.ts",
  "app/api/app/website/page-studio/publish/route.ts",
  "app/api/app/website/page-studio/rollback/route.ts",
  "lib/website-kompis-faq/import-server.ts",
  "lib/website-kompis-feedback/disposition-server.ts",
];
for (const rel of remainingKnowledgeRoutes) {
  const source = read(rel);
  assert.doesNotMatch(source, /Unauthorized/, rel);
  assert.doesNotMatch(source, /Failed to/, rel);
  assert.doesNotMatch(source, /Unable to/, rel);
  if (
    !rel.includes("platform-kompis-knowledge-video") &&
    !rel.includes("website-kompis-feedback/disposition-server")
  ) {
    assert.match(source, /unauthorized/, rel);
  }
  if (
    !rel.includes("website-kompis/faq") &&
    !rel.includes("website-kompis-feedback/disposition-server") &&
    !rel.includes("platform-portal/customers/[id]/website-kompis") &&
    !rel.includes("platform-portal/customers/[id]/domains") &&
    !rel.includes("platform-portal/customers/[id]/installations") &&
    !rel.includes("platform-portal/customers/[id]/domain-installation") &&
    !rel.includes("platform-portal/customers/[id]/kompis-bedrift") &&
    !rel.includes("platform-portal/customers/[id]/app-kompis-delivery") &&
    !rel.includes("app/api/app/kompis") &&
    !rel.includes("app/api/app/website")
  ) {
    assert.doesNotMatch(source, /error\.message/, rel);
  } else {
    assert.doesNotMatch(source, /error: error\.message/, rel);
    assert.doesNotMatch(source, /error: existingError\.message/, rel);
  }
}

const academyLanguagesRoute = read("app/api/academy-studio/languages/route.ts");
assert.match(academyLanguagesRoute, /loadAuthoritativeActiveLocales/);
assert.match(academyLanguagesRoute, /dynamic_catalog: loaded\.dynamicCatalog/);
assert.match(academyLanguagesRoute, /error: "read_failed"/);

const platformSupportRoutes = [
  "app/api/platform-portal/support-requests/route.ts",
  "app/api/platform-portal/support-requests/counts/route.ts",
  "app/api/platform-portal/support-requests/[id]/route.ts",
  "app/api/platform-portal/support-requests/[id]/timeline/route.ts",
  "app/api/platform-portal/support-requests/write/route.ts",
  "app/api/platform-portal/support-templates/route.ts",
  "app/api/platform-portal/support-signature/route.ts",
  "app/api/platform-portal/support-operator-notifications/route.ts",
];
for (const rel of platformSupportRoutes) {
  const source = read(rel);
  assert.doesNotMatch(source, /Unauthorized/, rel);
  assert.doesNotMatch(source, /"Forbidden"/, rel);
  assert.doesNotMatch(source, /Unable to/, rel);
  assert.match(source, /unauthorized/, rel);
}

const fabricPanel = read("components/app/knowledge-fabric-center/KnowledgeFabricCenterPanel.tsx");
assert.doesNotMatch(fabricPanel, /center\?\.error/);
assert.match(fabricPanel, /labels\.empty/);

const faqPanel = read("components/app/website-kompis/WebsiteKompisFaqAdminPanel.tsx");
assert.doesNotMatch(faqPanel, /setError\(body\.error/);
assert.match(faqPanel, /labels\.errorGeneric/);

const packKnowledgePanel = read("components/app/business-pack-knowledge-engine/BusinessPackKnowledgeCenterPanel.tsx");
assert.doesNotMatch(packKnowledgePanel, /body\.error/);
assert.match(packKnowledgePanel, /labels\.actionFailed/);

const packLanguagePanel = read("components/app/business-pack-language-engine/BusinessPackLanguageCenterPanel.tsx");
assert.doesNotMatch(packLanguagePanel, /body\.error/);
assert.match(packLanguagePanel, /labels\.actionFailed/);

const dispositionServer = read("lib/website-kompis-feedback/disposition-server.ts");
assert.doesNotMatch(dispositionServer, /The outcome was not confirmed/);
assert.doesNotMatch(dispositionServer, /The existing FAQ could not be linked/);
assert.doesNotMatch(dispositionServer, /The follow-up was not confirmed/);
assert.doesNotMatch(dispositionServer, /The FAQ is not ready to complete this case/);
assert.doesNotMatch(dispositionServer, /Publication was not confirmed for this case/);
assert.match(dispositionServer, /error: "unconfirmed"/);

const privilegedPlatformGuard = read("lib/auth/platform-server-access.ts");
assert.match(privilegedPlatformGuard, /error: "unauthorized"/);
assert.match(privilegedPlatformGuard, /error: "forbidden"/);
assert.doesNotMatch(privilegedPlatformGuard, /error: "Unauthorized"/);
assert.doesNotMatch(privilegedPlatformGuard, /error: "Forbidden"/);

const partnersPortalApiAccess = read("lib/partners-portal/server-access.ts");
assert.match(partnersPortalApiAccess, /error: "unauthorized"/);
assert.match(partnersPortalApiAccess, /error: "forbidden"/);
assert.doesNotMatch(partnersPortalApiAccess, /error: "Unauthorized"/);
assert.doesNotMatch(partnersPortalApiAccess, /error: "Forbidden"/);

const sellerOperationalAccess = read("lib/certified-sales-partner/seller-operational-access.ts");
assert.match(sellerOperationalAccess, /error: "unauthorized"/);
assert.match(sellerOperationalAccess, /error: "forbidden"/);
assert.doesNotMatch(sellerOperationalAccess, /error: "Unauthorized"/);
assert.doesNotMatch(sellerOperationalAccess, /error: "Forbidden"/);

const partnerMessageRoutes = [
  "app/api/certified-sales-partner/messages/route.ts",
  "app/api/certified-sales-partner/messages/unread-count/route.ts",
  "app/api/certified-sales-partner/messages/read/route.ts",
  "app/api/certified-sales-partner/messages/folder/route.ts",
];
for (const rel of partnerMessageRoutes) {
  const source = read(rel);
  assert.match(source, /requirePartnersPortalApiAccess/, rel);
  assert.doesNotMatch(source, /Unauthorized/, rel);
  assert.doesNotMatch(source, /Forbidden/, rel);
}

const supportWritePanel = read("components/platform/support-center/PlatformSupportCenterPanel.tsx");
assert.match(supportWritePanel, /labels\.detail\.writeErrors/);
assert.doesNotMatch(supportWritePanel, /json\.error\.trim/);

const messagesPanel = read("components/app/tenant-seller-messages/TenantCommercialMessagesPanel.tsx");
assert.match(messagesPanel, /labels\.loadError/);
assert.doesNotMatch(messagesPanel, /payload\.error/);
assert.match(messagesPanel, /dispatchOpenKompis/);

const languageAdministrationRoute = read("app/api/super-portal/language-administration/route.ts");
assert.match(languageAdministrationRoute, /error: "unauthorized"/);
assert.match(languageAdministrationRoute, /error: "forbidden"/);
assert.doesNotMatch(languageAdministrationRoute, /mapSuperPortalDashboardAccessToResponse/);
assert.doesNotMatch(languageAdministrationRoute, /Unauthorized/);

const languageAdministrationPanel = read(
  "components/super-admin/super-portal/SuperPortalLanguageAdministrationPanel.tsx",
);
assert.match(languageAdministrationPanel, /labels\.loadError/);
assert.match(languageAdministrationPanel, /labels\.emptyTitle/);
assert.match(languageAdministrationPanel, /labels\.actionFailed/);
assert.doesNotMatch(languageAdministrationPanel, /body\.error/);

const domainSettingsCard = read("components/app/domain-license/WebsiteKompisDomainSettingsCard.tsx");
assert.match(domainSettingsCard, /labels\.loadError/);
assert.match(domainSettingsCard, /labels\.saveError/);
assert.doesNotMatch(domainSettingsCard, /setError\(body\.error/);
assert.doesNotMatch(domainSettingsCard, /body\.error \?\?/);

console.log("support-messages-kc-stable-errors.contract.test.ts: ok");
