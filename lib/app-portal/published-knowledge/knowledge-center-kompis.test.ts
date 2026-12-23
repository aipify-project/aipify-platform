import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const knowledgeCenter = readFileSync(
  join(process.cwd(), "components/app/knowledge/KnowledgeCenterPanel.tsx"),
  "utf8",
);
const knowledgeGaps = readFileSync(
  join(process.cwd(), "components/app/knowledge/KnowledgeGapsPanel.tsx"),
  "utf8",
);

assert.match(knowledgeCenter, /HomeKompisHelpButton/);
assert.match(knowledgeCenter, /query=\{`\$\{labels\.askKompis\}: \$\{labels\.title\}`\}/);
assert.match(knowledgeCenter, /labels\.loadError/);
assert.match(knowledgeCenter, /labels\.originalMarked/);
assert.match(knowledgeCenter, /if \(!res\.ok\)/);
assert.doesNotMatch(knowledgeCenter, /payload\.error/);
assert.doesNotMatch(knowledgeCenter, />\s*Retry\s*</);
assert.doesNotMatch(knowledgeCenter, /Knowledge Evolution/);
assert.doesNotMatch(knowledgeCenter, /· \{article\.language\}/);
assert.doesNotMatch(knowledgeCenter, /labels\.statuses\[article\.status\] \?\? article\.status/);
assert.match(knowledgeGaps, /HomeKompisHelpButton/);
assert.match(knowledgeGaps, /labels\.frequency/);
assert.match(knowledgeGaps, /labels\.loadError/);
assert.match(knowledgeGaps, /labels\.retry/);
assert.match(knowledgeGaps, /labels\.createFromGap/);
assert.match(knowledgeGaps, /labels\.dismiss/);
assert.match(knowledgeGaps, /if \(!res\.ok\)/);
assert.doesNotMatch(knowledgeGaps, /Asked \{gap\.frequency_count\} times/);

for (const file of [
  "components/app/corporate-memory/CorporateMemoryEnginePanel.tsx",
  "components/app/organizational-memory-center/OrganizationalMemoryCenterPanel.tsx",
  "components/app/organizational-learning-center/OrganizationalLearningCenterPanel.tsx",
  "app/app/knowledge/memory/page.tsx",
  "app/app/knowledge/evolution/page.tsx",
  "app/app/knowledge-center-engine/page.tsx",
  "components/app/settings/EmployeeKnowledgeAdminPanel.tsx",
  "components/app/settings/KnowledgeSettingsPanel.tsx",
  "components/app/app-portal/CommunicationsPanel.tsx",
  "components/app/app-portal/CommunicationDetailPanel.tsx",
  "components/app/service-experience/ServiceCommunicationsPanel.tsx",
  "components/app/learning-engine/LearningEngineDashboardPanel.tsx",
  "components/app/learning/LearningReviewCenterPanel.tsx",
  "components/app/learning-engine/LearningEngineSettingsPanel.tsx",
  "components/app/learning-engine/LearningEngineRulesPanel.tsx",
  "components/app/learning-engine/LearningEngineEventsPanel.tsx",
  "components/app/learning-engine/LearningEngineAuditPanel.tsx",
  "components/app/knowledge-network-operations/KnowledgeNetworkPanel.tsx",
  "components/app/knowledge-graph-operations/KnowledgeGraphPanel.tsx",
  "app/app/knowledge-fabric/layout.tsx",
  "components/app/knowledge-fabric-center/KnowledgeFabricCenterPanel.tsx",
  "app/app/business-pack-knowledge-engine/page.tsx",
  "app/app/marketplace/layout.tsx",
  "components/app/app-portal/CustomerAcademyPanel.tsx",
  "app/app/aipify-hosts/layout.tsx",
  "app/app/academy/layout.tsx",
  "app/app/desktop/layout.tsx",
  "components/app/implementation-onboarding-center/ImplementationOnboardingCenterPanel.tsx",
  "app/app/global-knowledge-exchange-engine/page.tsx",
  "app/app/aipify-knowledge-discovery-intelligent-search-engine/page.tsx",
  "app/app/aipify-enterprise-search-universal-knowledge-access-engine/page.tsx",
  "app/app/aipify-enterprise-knowledge-validation-quality-assurance-engine/page.tsx",
  "app/app/aipify-mentorship-knowledge-transfer-engine/page.tsx",
  "app/app/aipify-legacy-preservation-knowledge-continuity-engine/page.tsx",
  "components/app/customer-community-network-center/CommunityNetworkCenterPanel.tsx",
]) {
  const source = readFileSync(join(process.cwd(), file), "utf8");
  assert.match(source, /HomeKompisHelpButton/);
}

const desktopKnowledge = readFileSync(
  join(process.cwd(), "app/app/desktop/knowledge/page.tsx"),
  "utf8",
);
assert.doesNotMatch(desktopKnowledge, /Open Knowledge Center/);
assert.match(desktopKnowledge, /customerApp\.portalStructure\.nav\.knowledgeCenter/);

const packKnowledgePanel = readFileSync(
  join(process.cwd(), "components/app/business-pack-knowledge-engine/BusinessPackKnowledgeCenterPanel.tsx"),
  "utf8",
);
const packKnowledgePage = readFileSync(
  join(process.cwd(), "app/app/marketplace/packs/[packKey]/knowledge/page.tsx"),
  "utf8",
);
const packKnowledgeRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/business-pack-knowledge-engine/center/route.ts"),
  "utf8",
);
assert.match(packKnowledgePage, /initialLocale=\{locale\}/);
assert.match(packKnowledgePanel, /useState\(initialLocale\)/);
assert.match(packKnowledgePanel, /fetchClientActiveLocales/);
assert.match(packKnowledgePanel, /HomeKompisHelpButton/);
assert.match(packKnowledgePage, /wrapAssistantPageWithKompis/);
assert.doesNotMatch(packKnowledgePanel, /useState<PackLocale>\("en"\)/);
assert.doesNotMatch(packKnowledgePanel, /\["en", "no", "sv", "da"\]/);
assert.match(packKnowledgePanel, /toLocaleDateString\(dateLocale\)/);
assert.match(packKnowledgeRoute, /getLocale/);
assert.match(packKnowledgeRoute, /matchCustomerActiveLocale/);
assert.match(packKnowledgeRoute, /missing_locale_copy/);
assert.doesNotMatch(packKnowledgeRoute, /\?\? "en"/);

const sellerSectionHost = readFileSync(
  join(process.cwd(), "lib/app/render-app-seller-section.tsx"),
  "utf8",
);
const sellerSalesPage = readFileSync(
  join(process.cwd(), "app/app/sales-partner/sales-page/page.tsx"),
  "utf8",
);
assert.match(sellerSectionHost, /HomeKompisHelpButton/);
assert.match(sellerSectionHost, /query=\{input\.kompisQuery \?\? `\$\{askKompis\}: \$\{labels\.title\}`\}/);
assert.match(sellerSalesPage, /HomeKompisHelpButton|renderAppSellerSection/);

const installationWizard = readFileSync(
  join(process.cwd(), "components/app/app-portal/InstallationWizard.tsx"),
  "utf8",
);
assert.match(installationWizard, /fetchClientActiveLocales/);
assert.match(installationWizard, /listInstallationLocales/);

const storeRoute = readFileSync(join(process.cwd(), "app/api/app/store/route.ts"), "utf8");
const knowledgeSearchRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/knowledge/search/route.ts"),
  "utf8",
);
const knowledgeAnswerRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/knowledge/retrieve-answer/route.ts"),
  "utf8",
);
const sellerEmailStudioRoute = readFileSync(
  join(process.cwd(), "app/api/app/sales-partner/email-studio/route.ts"),
  "utf8",
);
assert.match(storeRoute, /getLocale/);
assert.match(storeRoute, /matchCustomerActiveLocale/);
assert.match(storeRoute, /missing_locale_copy/);
assert.doesNotMatch(storeRoute, /\?\? "en"/);
assert.match(knowledgeSearchRoute, /getLocale/);
assert.match(knowledgeSearchRoute, /matchCustomerActiveLocale/);
assert.match(
  knowledgeSearchRoute,
  /matchCustomerActiveLocale\(requestedRaw\) \|\|[\s\S]*matchCustomerActiveLocale\(await getLocale\(\)\)/,
);
assert.match(knowledgeSearchRoute, /missing_locale_copy/);
assert.doesNotMatch(knowledgeSearchRoute, /\?\? "en"/);
assert.match(knowledgeAnswerRoute, /getLocale/);
assert.match(knowledgeAnswerRoute, /matchCustomerActiveLocale/);
assert.match(
  knowledgeAnswerRoute,
  /matchCustomerActiveLocale\(requestedRaw\) \|\|[\s\S]*matchCustomerActiveLocale\(await getLocale\(\)\)/,
);
assert.match(knowledgeAnswerRoute, /missing_locale_copy/);
assert.doesNotMatch(knowledgeAnswerRoute, /\?\? "en"/);
assert.match(sellerEmailStudioRoute, /getLocale/);
assert.match(sellerEmailStudioRoute, /resolveEmailStudioWorkingLocale/);
assert.match(sellerEmailStudioRoute, /missing_locale_copy/);
assert.doesNotMatch(sellerEmailStudioRoute, /\?\? "en"/);

for (const file of [
  "app/app/explore/page.tsx",
  "app/app/store/[pack]/page.tsx",
  "app/app/install/page.tsx",
  "components/app/notifications/NotificationInboxPanel.tsx",
  "app/app/team/page.tsx",
  "app/app/account/page.tsx",
  "lib/app-portal/render-pages.tsx",
  "app/app/support-ai-engine/page.tsx",
  "app/app/self-support-engine/page.tsx",
  "app/app/settings/support-operations/page.tsx",
  "app/app/settings/business-dna/page.tsx",
  "app/app/settings/sales-partner/email-templates/page.tsx",
  "app/app/settings/sales-partner/branding/page.tsx",
  "lib/growth-partner-operations-center/section-page.tsx",
  "lib/reliability-operations-engine/customer-section-page.tsx",
  "app/app/sales-partner/products/page.tsx",
  "app/app/sales-partner/academy/page.tsx",
  "app/app/sales-partner/settings/page.tsx",
  "app/app/sales-partner/marketing/page.tsx",
  "app/app/sales-partner/sellers/page.tsx",
  "app/app/sales-partner/sales/page.tsx",
  "app/app/sales-partner/page.tsx",
  "app/app/sales-partner/recruitment/preview/page.tsx",
  "app/app/sales-partner/invite/accept/page.tsx",
  "app/app/sales-partner/messages/page.tsx",
  "lib/app/assistant-page-kompis.tsx",
  "app/app/profile/page.tsx",
  "app/app/account/preferences/page.tsx",
  "app/app/account/notifications/page.tsx",
  "app/app/account/integrations/page.tsx",
  "app/app/learning-center/page.tsx",
  "app/app/settings/assistant-identity/page.tsx",
  "app/app/dashboard/page.tsx",
  "app/app/website-kompis/layout.tsx",
  "app/app/settings/page.tsx",
  "app/app/settings/security/page.tsx",
  "app/app/settings/two-factor/page.tsx",
  "app/app/kompis-bedrift/layout.tsx",
  "app/app/security/layout.tsx",
  "app/app/organization/layout.tsx",
  "app/app/integrations/layout.tsx",
  "app/app/store/sales-partner/page.tsx",
  "app/app/command-center/layout.tsx",
  "app/app/onboarding/layout.tsx",
  "app/app/community/(network)/layout.tsx",
  "app/app/customer-success/layout.tsx",
  "app/app/feedback/layout.tsx",
  "app/app/memory/layout.tsx",
  "app/app/actions/layout.tsx",
  "app/app/companion/layout.tsx",
  "app/app/executive/layout.tsx",
  "app/app/desktop/layout.tsx",
  "app/app/operations/layout.tsx",
  "app/app/business-packs/layout.tsx",
  "app/app/trust/layout.tsx",
  "app/app/people/layout.tsx",
  "app/app/search/layout.tsx",
  "app/app/workforce/layout.tsx",
  "app/app/quality/layout.tsx",
  "app/app/quality-operations/layout.tsx",
  "app/app/automation/layout.tsx",
  "app/app/briefing/layout.tsx",
  "app/app/procurement/layout.tsx",
  "app/app/risk/layout.tsx",
  "app/app/resilience/layout.tsx",
  "app/app/scheduling/layout.tsx",
  "app/app/sales/layout.tsx",
  "app/app/projects/layout.tsx",
  "app/app/documents/layout.tsx",
  "app/app/customers/layout.tsx",
  "app/app/cases/layout.tsx",
  "app/app/communications/layout.tsx",
  "app/app/assets/layout.tsx",
  "app/app/analytics/layout.tsx",
  "app/app/compliance/layout.tsx",
  "app/app/calendar/layout.tsx",
  "app/app/simulations/layout.tsx",
  "app/app/proactive/layout.tsx",
  "app/app/value/layout.tsx",
  "app/app/partners/layout.tsx",
  "app/app/aos/layout.tsx",
  "app/app/absence/layout.tsx",
  "app/app/appointments/layout.tsx",
  "app/app/business-continuity/layout.tsx",
  "app/app/checkout/layout.tsx",
  "app/app/client-relationships/layout.tsx",
  "app/app/compensation/layout.tsx",
  "app/app/digital-employees/layout.tsx",
  "app/app/events/layout.tsx",
  "app/app/evolution/layout.tsx",
  "app/app/profitability/layout.tsx",
  "app/app/rental/layout.tsx",
  "app/app/revenue/layout.tsx",
  "app/app/revenue-growth/layout.tsx",
  "app/app/strategy/layout.tsx",
  "app/app/system-health/layout.tsx",
  "app/app/time-attendance/layout.tsx",
  "app/app/workforce-scheduling/layout.tsx",
  "app/app/inventory/layout.tsx",
  "app/app/settings/business-packs/layout.tsx",
  "app/app/services/layout.tsx",
  "app/app/action-center/page.tsx",
  "app/app/approvals/page.tsx",
  "app/app/skills/layout.tsx",
  "app/app/notifications/page.tsx",
  "app/app/installations/page.tsx",
  "app/app/presence/page.tsx",
  "app/app/licenses/page.tsx",
  "app/app/settings/developer/page.tsx",
  "app/app/settings/sales-partner/onboarding/page.tsx",
]) {
  const source = readFileSync(join(process.cwd(), file), "utf8");
  assert.match(source, /HomeKompisHelpButton/);
}

for (const file of [
  "app/api/aipify/business-pack-marketplace-engine/home/route.ts",
  "app/api/aipify/companion/chat/enqueue/route.ts",
  "app/api/app/sales-partner/seller-commission-terms/route.ts",
  "app/api/app/sales-partner/seller-commission-terms/seller-view/route.ts",
  "app/api/aipify/assistant-identity/phrases/render/route.ts",
  "app/api/platform-kompis-knowledge-video/authorized/route.ts",
  "app/api/certified-sales-partner/products/presentation/route.ts",
  "app/api/app/sales-partner/sellers/invite/route.ts",
  "app/api/support-intake/web/route.ts",
  "app/api/platform-kompis/answer-feedback/route.ts",
  "app/api/business-dna/knowledge/route.ts",
  "app/api/business-dna/templates/route.ts",
  "app/api/public/sales-partner/seller-commission-terms/route.ts",
  "app/api/aipify/support-requests/context/route.ts",
  "app/api/platform/communications/email-studio/route.ts",
  "app/api/platform-portal/commercial-entitlement/catalog/route.ts",
  "app/api/platform/language-center/route.ts",
  "app/api/assistant/route.ts",
  "app/api/support/email/draft/route.ts",
  "app/api/support/email/analyze/route.ts",
  "app/api/support/triage/route.ts",
  "app/api/support-operations/triage/route.ts",
  "app/api/aipify/assistant-identity/greeting/route.ts",
  "app/api/platform-kompis/ask/route.ts",
]) {
  const source = readFileSync(join(process.cwd(), file), "utf8");
  assert.match(source, /getLocale/);
  assert.doesNotMatch(source, /\?\? "en"/);
  assert.doesNotMatch(source, /\|\| "en"/);
}

const marketplaceHomeRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/business-pack-marketplace-engine/home/route.ts"),
  "utf8",
);
const platformEmailStudioRoute = readFileSync(
  join(process.cwd(), "app/api/platform/communications/email-studio/route.ts"),
  "utf8",
);
const supportIntakeWebRoute = readFileSync(
  join(process.cwd(), "app/api/support-intake/web/route.ts"),
  "utf8",
);
assert.match(marketplaceHomeRoute, /matchCustomerActiveLocale/);
assert.match(marketplaceHomeRoute, /missing_locale_copy/);
assert.match(platformEmailStudioRoute, /resolveEmailStudioWorkingLocale/);
assert.match(platformEmailStudioRoute, /missing_locale_copy/);
assert.match(supportIntakeWebRoute, /matchCustomerActiveLocale/);
assert.match(supportIntakeWebRoute, /mappedLocale \|\| \(await getLocale\(\)\)/);
assert.doesNotMatch(supportIntakeWebRoute, /unsupported_locale/);
assert.doesNotMatch(supportIntakeWebRoute, /mappedLocale \|\| requestedLocale/);
const languageCenterRoute = readFileSync(
  join(process.cwd(), "app/api/platform/language-center/route.ts"),
  "utf8",
);
const supportEligibleProductsRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/support-requests/eligible-products/route.ts"),
  "utf8",
);
assert.match(languageCenterRoute, /matchCustomerActiveLocale/);
assert.match(languageCenterRoute, /missing_locale_copy/);
assert.match(languageCenterRoute, /read_failed/);
assert.match(languageCenterRoute, /action_failed/);
assert.doesNotMatch(languageCenterRoute, /Failed to load Language Center/);
assert.doesNotMatch(languageCenterRoute, /Action failed/);
const languageCenterPanel = readFileSync(
  join(process.cwd(), "components/platform/language-center/PlatformLanguageCenterPanel.tsx"),
  "utf8",
);
assert.match(languageCenterPanel, /setFlash\(labels\.error\)/);
assert.doesNotMatch(languageCenterPanel, /setFlash\(data\.error \?\? labels\.error\)/);
assert.match(supportEligibleProductsRoute, /matchCustomerActiveLocale/);
assert.match(supportEligibleProductsRoute, /missing_locale_copy/);

const assistantRoute = readFileSync(join(process.cwd(), "app/api/assistant/route.ts"), "utf8");
assert.match(assistantRoute, /p_language: locale/);
assert.doesNotMatch(assistantRoute, /p_language: "en"/);
assert.doesNotMatch(assistantRoute, /Saved\. I'll help you remember/);
assert.doesNotMatch(assistantRoute, /Added to your calendar/);
assert.doesNotMatch(assistantRoute, /Your goal is set/);
assert.doesNotMatch(assistantRoute, /Focus mode is on/);
assert.match(assistantRoute, /developerLowConfidenceNote\(locale\)/);
assert.doesNotMatch(assistantRoute, /DEVELOPER_LOW_CONFIDENCE_NOTE/);

for (const file of [
  "app/app/assistant/page.tsx",
  "app/app/assistant/memory/page.tsx",
  "app/app/assistant/life/page.tsx",
  "app/app/assistant/goals/page.tsx",
  "app/app/assistant/identity/page.tsx",
  "app/app/assistant/relationships/page.tsx",
  "app/app/assistant/context/page.tsx",
  "app/app/assistant/calendars/page.tsx",
  "app/app/assistant/attention/page.tsx",
  "app/app/assistant/decisions/page.tsx",
  "app/app/recommendations/page.tsx",
  "app/app/settings/absence/page.tsx",
  "app/app/settings/action-access/page.tsx",
  "app/app/settings/automation/page.tsx",
  "app/app/settings/billing/checkout-vat/page.tsx",
  "app/app/settings/briefing/page.tsx",
  "app/app/settings/change-history/page.tsx",
  "app/app/settings/companion-presence/page.tsx",
  "app/app/settings/devices/page.tsx",
  "app/app/settings/devices/printers/page.tsx",
  "app/app/settings/devices/printers/history/page.tsx",
  "app/app/settings/governance/page.tsx",
  "app/app/settings/intelligence/page.tsx",
  "app/app/settings/module-access/page.tsx",
  "app/app/settings/navigation/page.tsx",
  "app/app/settings/organization-access/page.tsx",
  "app/app/settings/personalization/page.tsx",
  "app/app/settings/predictions/page.tsx",
  "app/app/settings/quality/page.tsx",
  "app/app/settings/roles-permissions/page.tsx",
  "app/app/settings/updates/page.tsx",
  "app/app/settings/working-style/page.tsx",
  "app/app/activity/page.tsx",
  "app/app/tasks/page.tsx",
  "app/app/resource-center/page.tsx",
  "app/app/simulation/page.tsx",
  "app/app/since-last-login/page.tsx",
  "app/app/workflows/page.tsx",
  "app/app/predictions/page.tsx",
  "app/app/workspace/page.tsx",
  "app/app/workspaces/page.tsx",
  "app/app/welcome/page.tsx",
  "app/app/personality/page.tsx",
  "app/app/real-estate/page.tsx",
  "app/app/professional-services/page.tsx",
  "app/app/product-automation/page.tsx",
  "app/app/platform-install/page.tsx",
  "app/app/secure-ai-actions/page.tsx",
  "app/app/value-engine/page.tsx",
  "app/app/value-realization-engine/page.tsx",
  "app/app/community/admin/page.tsx",
  "app/app/subscription-required/page.tsx",
  "app/app/kompis/page.tsx",
  "app/app/aipify-core/page.tsx",
  "app/app/agents/page.tsx",
  "app/app/bookings/page.tsx",
  "app/app/finance/page.tsx",
  "app/app/employees/page.tsx",
  "app/app/goals/page.tsx",
  "app/app/governance/policies/page.tsx",
  "app/app/intelligence/briefing/page.tsx",
  "app/app/platform/integrations/page.tsx",
  "app/app/website/page-studio/page.tsx",
  "app/app/billing/profile/page.tsx",
  "app/app/growth-partner/business-planning/page.tsx",
  "app/app/growth-partner/campaigns/page.tsx",
  "app/app/growth-partner/core-values/page.tsx",
  "app/app/growth-partner/marketing/page.tsx",
  "app/app/marketplace/packs/[packKey]/page.tsx",
  "app/app/marketplace/packs/[packKey]/knowledge/page.tsx",
  "app/app/marketplace/packs/[packKey]/languages/page.tsx",
  "app/app/marketplace/packs/[packKey]/legal/page.tsx",
  "app/app/marketplace/packs/[packKey]/license/page.tsx",
  "app/app/marketplace/packs/[packKey]/install/page.tsx",
]) {
  const source = readFileSync(join(process.cwd(), file), "utf8");
  assert.match(source, /wrapAssistantPageWithKompis/);
}

const knowledgeRetrieve = readFileSync(join(process.cwd(), "lib/aipify/knowledge/retrieve.ts"), "utf8");
assert.doesNotMatch(knowledgeRetrieve, /\?\? "en"/);

const knowledgeSeedImport = readFileSync(join(process.cwd(), "lib/aipify/knowledge/import-seed.ts"), "utf8");
assert.doesNotMatch(knowledgeSeedImport, /language: "en"/);
assert.doesNotMatch(knowledgeSeedImport, /fm\.language \?\? "en"/);

const tenantSeedImport = readFileSync(join(process.cwd(), "lib/aipify/pilot/import-knowledge.ts"), "utf8");
assert.doesNotMatch(tenantSeedImport, /fm\.language \?\? "en"/);

const supportEmailDraft = readFileSync(
  join(process.cwd(), "app/api/support/email/draft/route.ts"),
  "utf8",
);
const supportEmailAnalyze = readFileSync(
  join(process.cwd(), "app/api/support/email/analyze/route.ts"),
  "utf8",
);
const supportTriageRoute = readFileSync(
  join(process.cwd(), "app/api/support/triage/route.ts"),
  "utf8",
);
const supportOperationsTriageRoute = readFileSync(
  join(process.cwd(), "app/api/support-operations/triage/route.ts"),
  "utf8",
);
const businessDnaKnowledgeRoute = readFileSync(
  join(process.cwd(), "app/api/business-dna/knowledge/route.ts"),
  "utf8",
);
const businessDnaTemplatesRoute = readFileSync(
  join(process.cwd(), "app/api/business-dna/templates/route.ts"),
  "utf8",
);
const assistantGreetingRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/assistant-identity/greeting/route.ts"),
  "utf8",
);
const assistantPhraseRenderRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/assistant-identity/phrases/render/route.ts"),
  "utf8",
);
assert.doesNotMatch(supportEmailDraft, /\?\? "there"/);
assert.match(supportEmailDraft, /matchCustomerActiveLocale/);
assert.match(supportEmailDraft, /missing_locale_copy/);
assert.match(supportEmailDraft, /getLocale/);
assert.doesNotMatch(supportEmailDraft, /error\.message/);
assert.match(supportEmailAnalyze, /matchCustomerActiveLocale/);
assert.match(supportEmailAnalyze, /missing_locale_copy/);
assert.match(supportEmailAnalyze, /getLocale/);
assert.doesNotMatch(supportEmailAnalyze, /error\.message/);
assert.match(supportTriageRoute, /matchCustomerActiveLocale/);
assert.match(supportTriageRoute, /missing_locale_copy/);
assert.match(supportTriageRoute, /getLocale/);
assert.doesNotMatch(supportTriageRoute, /error\.message/);
assert.match(supportOperationsTriageRoute, /matchCustomerActiveLocale/);
assert.match(supportOperationsTriageRoute, /missing_locale_copy/);
assert.match(supportOperationsTriageRoute, /getLocale/);
assert.doesNotMatch(supportOperationsTriageRoute, /error\.message/);
assert.match(businessDnaKnowledgeRoute, /matchCustomerActiveLocale/);
assert.match(businessDnaKnowledgeRoute, /missing_locale_copy/);
assert.match(businessDnaKnowledgeRoute, /getLocale/);
assert.match(
  businessDnaKnowledgeRoute,
  /matchCustomerActiveLocale\(requestedRaw\) \|\|[\s\S]*matchCustomerActiveLocale\(await getLocale\(\)\)/,
);
assert.doesNotMatch(businessDnaKnowledgeRoute, /error\.message/);
assert.doesNotMatch(businessDnaKnowledgeRoute, /Knowledge request failed/);
assert.doesNotMatch(businessDnaKnowledgeRoute, /Knowledge create failed/);
assert.doesNotMatch(businessDnaKnowledgeRoute, /category, question, and answer required/);
assert.match(businessDnaTemplatesRoute, /matchCustomerActiveLocale/);
assert.match(businessDnaTemplatesRoute, /missing_locale_copy/);
assert.match(businessDnaTemplatesRoute, /getLocale/);
assert.match(
  businessDnaTemplatesRoute,
  /matchCustomerActiveLocale\(requestedRaw\) \|\|[\s\S]*matchCustomerActiveLocale\(await getLocale\(\)\)/,
);
assert.doesNotMatch(businessDnaTemplatesRoute, /error\.message/);
assert.doesNotMatch(businessDnaTemplatesRoute, /Templates request failed/);
assert.doesNotMatch(businessDnaTemplatesRoute, /Template create failed/);
assert.doesNotMatch(
  businessDnaTemplatesRoute,
  /template_name, category, subject, and body required/,
);
assert.match(assistantGreetingRoute, /matchCustomerActiveLocale/);
assert.match(assistantGreetingRoute, /missing_locale_copy/);
assert.match(assistantGreetingRoute, /getLocale/);
assert.doesNotMatch(assistantGreetingRoute, /error\.message/);
assert.match(assistantPhraseRenderRoute, /matchCustomerActiveLocale/);
assert.match(assistantPhraseRenderRoute, /missing_locale_copy/);
assert.match(assistantPhraseRenderRoute, /getLocale/);
assert.doesNotMatch(assistantPhraseRenderRoute, /error\.message/);

const supportContextRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/support-requests/context/route.ts"),
  "utf8",
);
assert.match(supportContextRoute, /matchCustomerActiveLocale/);
assert.match(supportContextRoute, /missing_locale_copy/);
assert.match(
  supportContextRoute,
  /matchCustomerActiveLocale\(requestedRaw\) \|\|[\s\S]*matchCustomerActiveLocale\(await getLocale\(\)\)/,
);
assert.doesNotMatch(supportContextRoute, /aipify_locale=/);
assert.doesNotMatch(supportContextRoute, /return "en"/);

const cspOnboardingEmail = readFileSync(
  join(process.cwd(), "lib/certified-sales-partner/onboarding-email.ts"),
  "utf8",
);
const cspOnboardingCopy = readFileSync(
  join(process.cwd(), "lib/certified-sales-partner/onboarding-email-copy.ts"),
  "utf8",
);
assert.match(cspOnboardingEmail, /locale_unavailable/);
assert.doesNotMatch(cspOnboardingEmail, /input\.locale \?\? "en"/);
assert.doesNotMatch(cspOnboardingCopy, /return "en"/);

const sellerConfirmation = readFileSync(
  join(process.cwd(), "lib/growth-partner-signup/confirmation-email.ts"),
  "utf8",
);
assert.match(sellerConfirmation, /Missing or malformed tags stay empty/);
assert.doesNotMatch(sellerConfirmation, /input\.locale \?\? "en"/);
assert.doesNotMatch(sellerConfirmation, /hasGpSellerEmailCopy\(adminLocale\) \? adminLocale : "en"/);

const recruitmentPreview = readFileSync(
  join(process.cwd(), "app/app/sales-partner/recruitment/preview/page.tsx"),
  "utf8",
);
assert.doesNotMatch(recruitmentPreview, /\?\s*"en"/);
assert.doesNotMatch(recruitmentPreview, /:\s*"en"/);

const inviteAcceptPage = readFileSync(
  join(process.cwd(), "app/app/sales-partner/invite/accept/page.tsx"),
  "utf8",
);
assert.doesNotMatch(inviteAcceptPage, /"Seller invitation"/);
assert.doesNotMatch(inviteAcceptPage, /Something unexpected happened/);

const kompisAskRoute = readFileSync(
  join(process.cwd(), "app/api/platform-kompis/ask/route.ts"),
  "utf8",
);
assert.match(kompisAskRoute, /getLocale/);
assert.doesNotMatch(kompisAskRoute, /return "en"/);

const settlementDocument = readFileSync(
  join(process.cwd(), "lib/certified-sales-partner/settlement-document.ts"),
  "utf8",
);
assert.doesNotMatch(settlementDocument, /\(locale \?\? "en"\)/);
assert.match(settlementDocument, /return \(STATEMENT_LOCALES as readonly string\[\]\)\.includes\(code\) \? \(code as StatementLocale\) : "";/);

const cspAdminNotify = readFileSync(
  join(process.cwd(), "lib/certified-sales-partner/admin-notify.ts"),
  "utf8",
);
assert.doesNotMatch(cspAdminNotify, /input\.locale \?\? "en"/);
assert.match(cspAdminNotify, /locale: input\.locale \?\? ""/);

const brandingRoute = readFileSync(
  join(process.cwd(), "app/api/app/sales-partner/branding/route.ts"),
  "utf8",
);
assert.doesNotMatch(brandingRoute, /default_locale \?\? "en"/);
assert.match(brandingRoute, /storedDefaultLocale \|\| programLocales\[0\] \|\| ""/);
assert.doesNotMatch(brandingRoute, /: \["en"\]/);
assert.doesNotMatch(brandingRoute, /: "en"/);
assert.match(brandingRoute, /defaultSalesPartnerWhiteLabel\(\)\.programLocales/);

const sellerFamilyTitle = readFileSync(
  join(process.cwd(), "lib/sales-partner-commercial-product/seller-sales-products.ts"),
  "utf8",
);
assert.doesNotMatch(sellerFamilyTitle, /entry\.copy\.en\?\.title/);
assert.match(sellerFamilyTitle, /cspProductDisplayNameForLocale/);
assert.match(sellerFamilyTitle, /matchCustomerActiveLocale\(locale\)/);
assert.doesNotMatch(sellerFamilyTitle, /input\.locale \?\? "en"/);
assert.doesNotMatch(sellerFamilyTitle, /pricePerMonthSuffix \?\? "\/mo"/);
assert.doesNotMatch(sellerFamilyTitle, /pricePerYearSuffix \?\? "\/yr"/);

const sellerCatalogLoad = readFileSync(
  join(process.cwd(), "lib/sales-partner-commercial-product/seller-aipify-catalog-load.ts"),
  "utf8",
);
assert.doesNotMatch(sellerCatalogLoad, /entry\?\.copy\.en\?\.title/);
assert.match(sellerCatalogLoad, /matchCustomerActiveLocale\(locale\)/);

const gpSectionPage = readFileSync(
  join(process.cwd(), "lib/growth-partner-operations-center/section-page.tsx"),
  "utf8",
);
assert.match(gpSectionPage, /HomeKompisHelpButton/);
assert.doesNotMatch(gpSectionPage, /activeSection === "support"/);

const gpForecastPanel = readFileSync(
  join(process.cwd(), "components/growth-partner-forecast/GrowthPartnerForecastPanel.tsx"),
  "utf8",
);
assert.doesNotMatch(gpForecastPanel, /locale = "en"/);
assert.match(gpForecastPanel, /locale: string/);

const knowledgeParse = readFileSync(
  join(process.cwd(), "lib/aipify/knowledge/parse.ts"),
  "utf8",
);
assert.doesNotMatch(knowledgeParse, /asString\(data\.language, "en"\)/);
assert.doesNotMatch(knowledgeParse, /default_language: asString\(settings\.default_language, "en"\)/);
assert.doesNotMatch(knowledgeParse, /fallback_language: asString\(settings\.fallback_language, "en"\)/);

const recruitmentSettings = readFileSync(
  join(
    process.cwd(),
    "components/app/sales-partner-commercial/SalesPartnerRecruitmentSettingsPanel.tsx",
  ),
  "utf8",
);
assert.doesNotMatch(recruitmentSettings, /operatorLocale = "en"/);
assert.doesNotMatch(recruitmentSettings, /: "en"/);
assert.match(recruitmentSettings, /storedContentLocale \|\| operatorSessionLocale/);

const settingsHub = readFileSync(
  join(process.cwd(), "components/app/sales-partner-commercial/SalesPartnerSettingsHubPanel.tsx"),
  "utf8",
);
assert.doesNotMatch(settingsHub, /locale\.trim\(\) \|\| "en"/);
assert.match(settingsHub, /CommerceIntegrationCenterPanel labels=\{labels\} locale=\{locale\}/);

const salesCommissionHub = readFileSync(
  join(process.cwd(), "components/app/sales-partner-commercial/SalesPartnerSalesCommissionHubPanel.tsx"),
  "utf8",
);
assert.doesNotMatch(salesCommissionHub, /locale = "en"/);
assert.doesNotMatch(salesCommissionHub, /locale \|\| "en"/);

const productImportPanel = readFileSync(
  join(process.cwd(), "components/app/sales-partner-commercial/CommerceProductImportPanel.tsx"),
  "utf8",
);
assert.doesNotMatch(productImportPanel, /formatMoney\(p\.priceMinor, p\.currency, "en"\)/);
assert.doesNotMatch(productImportPanel, /localeHint \|\| "en"/);

const desktopHistoryPage = readFileSync(
  join(process.cwd(), "app/app/desktop/history/page.tsx"),
  "utf8",
);
assert.match(desktopHistoryPage, /locale=\{locale\}/);

const appStoreHome = readFileSync(
  join(process.cwd(), "components/app/app-store/AppStoreHomePanel.tsx"),
  "utf8",
);
assert.doesNotMatch(appStoreHome, /locale = "en"/);

const catalogCopy = readFileSync(
  join(process.cwd(), "lib/app-portal/customer-catalog/resolve-product-copy.ts"),
  "utf8",
);
assert.doesNotMatch(catalogCopy, /locale: string = "en"/);
assert.doesNotMatch(catalogCopy, /locale \|\| "en"/);

const merchantDecideRoute = readFileSync(
  join(process.cwd(), "app/api/app/sales-partner/sellers/applications/decide/route.ts"),
  "utf8",
);
assert.doesNotMatch(merchantDecideRoute, /: "en"/);

const sellerEmailPreviewRoute = readFileSync(
  join(process.cwd(), "app/api/app/sales-partner/email/preview/route.ts"),
  "utf8",
);
assert.doesNotMatch(sellerEmailPreviewRoute, /: "en"/);
assert.match(sellerEmailPreviewRoute, /getLocale/);
assert.match(sellerEmailPreviewRoute, /matchCustomerActiveLocale/);
assert.match(sellerEmailPreviewRoute, /missing_locale_copy/);

assert.doesNotMatch(sellerEmailStudioRoute, /: "en"/);

const inviteStagingOnce = readFileSync(
  join(process.cwd(), "app/api/app/sales-partner/sellers/invite/staging-transport-once/route.ts"),
  "utf8",
);
const inviteProductionOnce = readFileSync(
  join(process.cwd(), "app/api/app/sales-partner/sellers/invite/production-transport-once/route.ts"),
  "utf8",
);
assert.doesNotMatch(inviteStagingOnce, /: "en"/);
assert.doesNotMatch(inviteProductionOnce, /: "en"/);
assert.match(inviteStagingOnce, /missing_locale_copy/);
assert.match(inviteProductionOnce, /missing_locale_copy/);

const globalExpansionPanel = readFileSync(
  join(process.cwd(), "components/app/global-expansion/GlobalExpansionDashboardPanel.tsx"),
  "utf8",
);
assert.doesNotMatch(globalExpansionPanel, /default_language \?\? "en"/);

const partnerCommsParse = readFileSync(
  join(process.cwd(), "lib/partner-communications-email/parse.ts"),
  "utf8",
);
assert.doesNotMatch(partnerCommsParse, /default_language: str\(t\.default_language, "en"\)/);

const partnerCommsQueue = readFileSync(
  join(process.cwd(), "lib/core/partner-communications-email.ts"),
  "utf8",
);
assert.doesNotMatch(partnerCommsQueue, /language \?\? "en"/);
assert.match(partnerCommsQueue, /missing_locale_copy/);

const emailStudioKompisAssist = readFileSync(
  join(process.cwd(), "lib/email-studio/kompis-assist.ts"),
  "utf8",
);
const emailStudioPaidCompletion = readFileSync(
  join(process.cwd(), "lib/email-studio/kompis-paid-completion.ts"),
  "utf8",
);
assert.doesNotMatch(emailStudioKompisAssist, /targetLocale \?\? "en"/);
assert.doesNotMatch(emailStudioPaidCompletion, /targetLocale \?\? "en"/);
assert.match(emailStudioPaidCompletion, /missing_locale_copy/);

const appProductMediaSignedUrl = readFileSync(
  join(process.cwd(), "app/api/app/products/media/signed-url/route.ts"),
  "utf8",
);
assert.doesNotMatch(appProductMediaSignedUrl, /: "en"/);
assert.match(appProductMediaSignedUrl, /getLocale/);
assert.match(appProductMediaSignedUrl, /matchCustomerActiveLocale/);
assert.match(appProductMediaSignedUrl, /missing_locale_copy/);

const websitePreviewRoute = readFileSync(
  join(process.cwd(), "app/api/app/website/preview/route.ts"),
  "utf8",
);
const websiteRollbackPreviewRoute = readFileSync(
  join(process.cwd(), "app/api/app/website/rollback/preview/route.ts"),
  "utf8",
);
assert.doesNotMatch(websitePreviewRoute, /: "en"/);
assert.doesNotMatch(websiteRollbackPreviewRoute, /: "en"/);
assert.doesNotMatch(websitePreviewRoute, /Preview locale is required/);
assert.doesNotMatch(websiteRollbackPreviewRoute, /Preview locale is required/);
assert.match(websitePreviewRoute, /getLocale/);
assert.match(websitePreviewRoute, /matchCustomerActiveLocale/);
assert.match(websitePreviewRoute, /missing_locale_copy/);
assert.match(websiteRollbackPreviewRoute, /getLocale/);
assert.match(websiteRollbackPreviewRoute, /matchCustomerActiveLocale/);
assert.match(websiteRollbackPreviewRoute, /missing_locale_copy/);

const pageStudioGenerateRoute = readFileSync(
  join(process.cwd(), "app/api/app/website/page-studio/generate/route.ts"),
  "utf8",
);
assert.doesNotMatch(pageStudioGenerateRoute, /: "en"/);
assert.match(pageStudioGenerateRoute, /getLocale/);
assert.match(pageStudioGenerateRoute, /matchCustomerActiveLocale/);
assert.match(pageStudioGenerateRoute, /missing_locale_copy/);

const partnerProductMediaSignedUrl = readFileSync(
  join(process.cwd(), "app/api/certified-sales-partner/products/media/signed-url/route.ts"),
  "utf8",
);
const platformProductMediaSignedUrl = readFileSync(
  join(process.cwd(), "app/api/platform/sellers/products/media/signed-url/route.ts"),
  "utf8",
);
const partnerProductPresentation = readFileSync(
  join(process.cwd(), "app/api/certified-sales-partner/products/presentation/route.ts"),
  "utf8",
);
const platformCatalogRoute = readFileSync(
  join(process.cwd(), "app/api/platform-portal/commercial-entitlement/catalog/route.ts"),
  "utf8",
);
const knowledgeVideoPlayback = readFileSync(
  join(process.cwd(), "app/api/platform-kompis-knowledge-video/signed-playback/route.ts"),
  "utf8",
);
const knowledgeVideoAuthorized = readFileSync(
  join(process.cwd(), "app/api/platform-kompis-knowledge-video/authorized/route.ts"),
  "utf8",
);
const approvedProductContentParse = readFileSync(
  join(process.cwd(), "lib/product-catalog/locale-media-core.ts"),
  "utf8",
);
assert.doesNotMatch(partnerProductMediaSignedUrl, /: "en"/);
assert.match(partnerProductMediaSignedUrl, /getLocale/);
assert.match(partnerProductMediaSignedUrl, /matchCustomerActiveLocale/);
assert.match(partnerProductMediaSignedUrl, /missing_locale_copy/);
assert.doesNotMatch(platformProductMediaSignedUrl, /: "en"/);
assert.match(platformProductMediaSignedUrl, /getLocale/);
assert.match(platformProductMediaSignedUrl, /matchCustomerActiveLocale/);
assert.match(platformProductMediaSignedUrl, /missing_locale_copy/);
assert.doesNotMatch(partnerProductPresentation, /: "en"/);
assert.match(partnerProductPresentation, /resolveProductCatalogLocale/);
assert.match(partnerProductPresentation, /missing_locale_copy/);
assert.doesNotMatch(platformCatalogRoute, /: "en"/);
assert.match(platformCatalogRoute, /resolveProductCatalogLocale/);
assert.match(platformCatalogRoute, /missing_locale_copy/);
assert.doesNotMatch(knowledgeVideoPlayback, /: "en"/);
assert.match(knowledgeVideoPlayback, /getLocale/);
assert.match(knowledgeVideoPlayback, /missing_locale_copy/);
assert.match(knowledgeVideoPlayback, /matchCustomerActiveLocale/);
assert.match(knowledgeVideoAuthorized, /missing_locale_copy/);
assert.match(knowledgeVideoAuthorized, /matchCustomerActiveLocale/);
assert.doesNotMatch(approvedProductContentParse, /requestedLocale: asString\(root\.requested_locale \?\? root\.requestedLocale\) \?\? "en"/);

const knowledgeListRoute = readFileSync(
  join(process.cwd(), "app/api/app-portal/knowledge/route.ts"),
  "utf8",
);
const knowledgeArticleRoute = readFileSync(
  join(process.cwd(), "app/api/app-portal/knowledge/[id]/route.ts"),
  "utf8",
);
assert.match(knowledgeListRoute, /getLocale/);
assert.match(knowledgeListRoute, /missing_locale_copy/);
assert.match(knowledgeListRoute, /matchCustomerActiveLocale/);
assert.match(
  knowledgeListRoute,
  /matchCustomerActiveLocale\(requestedRaw\) \|\|[\s\S]*matchCustomerActiveLocale\(await getLocale\(\)\)/,
);
assert.match(knowledgeListRoute, /markPublishedKnowledgeListLocale/);
assert.match(knowledgeArticleRoute, /getLocale/);
assert.match(knowledgeArticleRoute, /missing_locale_copy/);
assert.match(knowledgeArticleRoute, /matchCustomerActiveLocale/);
assert.match(
  knowledgeArticleRoute,
  /matchCustomerActiveLocale\(requestedRaw\) \|\|[\s\S]*matchCustomerActiveLocale\(await getLocale\(\)\)/,
);
assert.match(knowledgeArticleRoute, /markPublishedKnowledgeItemLocale/);

const supportAssistantSearchRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/support-assistant/search/route.ts"),
  "utf8",
);
const supportAssistantContextRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/support-assistant/context/route.ts"),
  "utf8",
);
assert.match(supportAssistantSearchRoute, /matchCustomerActiveLocale/);
assert.match(supportAssistantSearchRoute, /missing_locale_copy/);
assert.match(supportAssistantSearchRoute, /isCoreLocale/);
assert.match(supportAssistantSearchRoute, /getLocale/);
assert.match(
  supportAssistantSearchRoute,
  /requestedLocale \|\| matchCustomerActiveLocale\(await getLocale\(\)\)/,
);
assert.doesNotMatch(supportAssistantSearchRoute, /requestedLocale \?\? appLocale/);
assert.doesNotMatch(supportAssistantSearchRoute, /Failed to search knowledge/);
assert.doesNotMatch(supportAssistantSearchRoute, /Unauthorized/);
assert.match(supportAssistantSearchRoute, /error_code: "unauthorized"/);
assert.match(supportAssistantSearchRoute, /read_failed/);
assert.match(supportAssistantContextRoute, /matchCustomerActiveLocale/);
assert.match(supportAssistantContextRoute, /missing_locale_copy/);
assert.match(supportAssistantContextRoute, /getLocale/);
assert.match(
  supportAssistantContextRoute,
  /matchCustomerActiveLocale\(requestedLanguage\) \|\|[\s\S]*matchCustomerActiveLocale\(await getLocale\(\)\)/,
);
assert.doesNotMatch(supportAssistantContextRoute, /body\.user_language \?\? locale/);
assert.doesNotMatch(supportAssistantContextRoute, /error\.message/);
assert.doesNotMatch(supportAssistantContextRoute, /Unauthorized/);
assert.match(supportAssistantContextRoute, /error_code: "unauthorized"/);
assert.match(supportAssistantContextRoute, /error_code: "read_failed"/);

const knowledgeCenterRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/knowledge/route.ts"),
  "utf8",
);
const organizationKnowledgeSearchRoute = readFileSync(
  join(process.cwd(), "app/api/knowledge/search/route.ts"),
  "utf8",
);
assert.match(knowledgeCenterRoute, /read_failed/);
assert.doesNotMatch(knowledgeCenterRoute, /error: message/);
const appKnowledgeRoute = readFileSync(
  join(process.cwd(), "app/api/app/knowledge/route.ts"),
  "utf8",
);
assert.match(appKnowledgeRoute, /read_failed/);
assert.match(appKnowledgeRoute, /unauthorized/);
assert.doesNotMatch(appKnowledgeRoute, /err\.message/);
assert.doesNotMatch(appKnowledgeRoute, /Failed to load knowledge/);
assert.doesNotMatch(appKnowledgeRoute, /error: message/);
assert.match(organizationKnowledgeSearchRoute, /matchCustomerActiveLocale/);
assert.match(organizationKnowledgeSearchRoute, /getLocale/);
assert.match(
  organizationKnowledgeSearchRoute,
  /matchCustomerActiveLocale\(requestedRaw\) \|\|[\s\S]*matchCustomerActiveLocale\(await getLocale\(\)\)/,
);
assert.doesNotMatch(organizationKnowledgeSearchRoute, /missing_locale_copy/);
assert.match(organizationKnowledgeSearchRoute, /if \(language\) filters\.language = language/);
assert.doesNotMatch(organizationKnowledgeSearchRoute, /error\.message/);
assert.match(knowledgeListRoute, /matchCustomerActiveLocale\(requestedRaw\) \|\|/);
assert.match(knowledgeArticleRoute, /matchCustomerActiveLocale\(requestedRaw\) \|\|/);
assert.doesNotMatch(appKnowledgeRoute, /error\.message/);
assert.match(knowledgeSearchRoute, /matchCustomerActiveLocale\(requestedRaw\) \|\|/);
assert.match(knowledgeSearchRoute, /getLocale/);
assert.match(knowledgeSearchRoute, /read_failed/);
assert.doesNotMatch(knowledgeSearchRoute, /error\.message/);
assert.doesNotMatch(knowledgeSearchRoute, /Unauthorized/);
assert.match(knowledgeSearchRoute, /error_code: "unauthorized"/);
assert.match(knowledgeAnswerRoute, /matchCustomerActiveLocale\(requestedRaw\) \|\|/);
assert.match(knowledgeAnswerRoute, /getLocale/);
assert.match(knowledgeAnswerRoute, /read_failed/);
assert.doesNotMatch(knowledgeAnswerRoute, /error\.message/);
assert.doesNotMatch(knowledgeAnswerRoute, /Unauthorized/);
assert.match(knowledgeAnswerRoute, /error_code: "unauthorized"/);

const knowledgeSettingsPanel = readFileSync(
  join(process.cwd(), "components/app/settings/KnowledgeSettingsPanel.tsx"),
  "utf8",
);
const knowledgeSettingsRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/knowledge/settings/route.ts"),
  "utf8",
);
const organizationKnowledgeImportRoute = readFileSync(
  join(process.cwd(), "app/api/knowledge/import/route.ts"),
  "utf8",
);
const organizationKnowledgePublishRoute = readFileSync(
  join(process.cwd(), "app/api/knowledge/articles/publish/route.ts"),
  "utf8",
);
const knowledgeSeedImportRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/knowledge/import-seed-content/route.ts"),
  "utf8",
);
assert.match(knowledgeSettingsPanel, /labels\.saveError/);
assert.match(knowledgeSettingsPanel, /if \(!res\.ok\)/);
assert.match(knowledgeSettingsRoute, /save_failed/);
assert.match(knowledgeSettingsRoute, /read_failed/);
assert.doesNotMatch(knowledgeSettingsRoute, /error: message/);
assert.match(organizationKnowledgeImportRoute, /import_failed/);
assert.doesNotMatch(organizationKnowledgeImportRoute, /error\.message/);
assert.match(organizationKnowledgePublishRoute, /publish_failed/);
assert.doesNotMatch(organizationKnowledgePublishRoute, /error\.message/);
assert.match(knowledgeSeedImportRoute, /import_unavailable/);
assert.doesNotMatch(knowledgeSeedImportRoute, /temporarily unavailable/);
assert.doesNotMatch(knowledgeSeedImportRoute, /from "@\/lib\/aipify\/knowledge\/import-seed"/);

const supportOperationsRoute = readFileSync(
  join(process.cwd(), "app/api/support-operations/route.ts"),
  "utf8",
);
const supportOperationsReadinessRoute = readFileSync(
  join(process.cwd(), "app/api/support-operations/readiness/route.ts"),
  "utf8",
);
const supportResponseActionRoute = readFileSync(
  join(process.cwd(), "app/api/support/responses/[id]/[action]/route.ts"),
  "utf8",
);
const supportSendApprovedRoute = readFileSync(
  join(process.cwd(), "app/api/support/email/send-approved/route.ts"),
  "utf8",
);
const supportSuggestRoute = readFileSync(
  join(process.cwd(), "app/api/support/cases/[caseId]/suggest/route.ts"),
  "utf8",
);
const supportOperationsPanel = readFileSync(
  join(process.cwd(), "components/app/settings/SupportOperationsAdminPanel.tsx"),
  "utf8",
);
const supportAiEnginePanel = readFileSync(
  join(process.cwd(), "components/app/support-ai-engine/SupportAiEngineDashboardPanel.tsx"),
  "utf8",
);
assert.match(supportOperationsRoute, /read_failed/);
assert.match(supportOperationsRoute, /save_failed/);
assert.match(supportOperationsRoute, /action_failed/);
assert.doesNotMatch(supportOperationsRoute, /error\.message/);
assert.doesNotMatch(supportOperationsRoute, /Unauthorized/);
assert.match(supportOperationsRoute, /error_code: "unauthorized"/);
assert.match(supportOperationsReadinessRoute, /read_failed/);
assert.doesNotMatch(supportOperationsReadinessRoute, /error\.message/);
assert.match(supportResponseActionRoute, /action_failed/);
assert.doesNotMatch(supportResponseActionRoute, /error\.message/);
assert.match(supportSendApprovedRoute, /send_failed/);
assert.doesNotMatch(supportSendApprovedRoute, /error\.message/);
assert.doesNotMatch(supportSendApprovedRoute, /approveError\.message/);
assert.match(supportSuggestRoute, /suggest_failed/);
assert.doesNotMatch(supportSuggestRoute, /error\.message/);
const supportCaseCreateRoute = readFileSync(
  join(process.cwd(), "app/api/support/cases/route.ts"),
  "utf8",
);
const supportCaseKnowledgeRoute = readFileSync(
  join(process.cwd(), "app/api/support/cases/[caseId]/knowledge/route.ts"),
  "utf8",
);
const supportCaseUnderstandRoute = readFileSync(
  join(process.cwd(), "app/api/support/cases/[caseId]/understand/route.ts"),
  "utf8",
);
const supportCaseProposalRoute = readFileSync(
  join(process.cwd(), "app/api/support/cases/[caseId]/proposal/route.ts"),
  "utf8",
);
const supportCasePrioritizeRoute = readFileSync(
  join(process.cwd(), "app/api/support/cases/[caseId]/prioritize/route.ts"),
  "utf8",
);
const supportAiCore = readFileSync(join(process.cwd(), "lib/core/support-ai.ts"), "utf8");
const knowledgeAnswerRouteSource = readFileSync(
  join(process.cwd(), "app/api/aipify/knowledge/retrieve-answer/route.ts"),
  "utf8",
);
assert.match(supportCaseCreateRoute, /create_failed/);
assert.doesNotMatch(supportCaseCreateRoute, /Failed to create support case/);
assert.match(supportCaseKnowledgeRoute, /read_failed/);
assert.doesNotMatch(supportCaseKnowledgeRoute, /Failed to retrieve support case knowledge/);
assert.match(supportCaseUnderstandRoute, /action_failed/);
assert.doesNotMatch(supportCaseUnderstandRoute, /Failed to understand support case/);
assert.match(supportCaseProposalRoute, /action_failed/);
assert.doesNotMatch(supportCaseProposalRoute, /Failed to propose support case response/);
assert.match(supportCasePrioritizeRoute, /action_failed/);
assert.doesNotMatch(supportCasePrioritizeRoute, /Failed to prioritize support case/);
assert.doesNotMatch(supportAiCore, /Failed to /);
assert.doesNotMatch(supportAiCore, /Invalid case id/);
assert.doesNotMatch(supportAiCore, /error: "Case not found"/);
assert.doesNotMatch(supportAiCore, /error: message/);
assert.doesNotMatch(supportAiCore, /Unauthorized/);
assert.match(supportAiCore, /error_code: "unauthorized"/);
assert.match(supportAiCore, /case_not_found/);
assert.match(supportAiCore, /invalid_case_id/);
assert.match(knowledgeAnswerRouteSource, /query_required/);
assert.doesNotMatch(knowledgeAnswerRouteSource, /Query required/);
assert.match(supportOperationsPanel, /labels\.loadError/);
assert.match(supportOperationsPanel, /labels\.saveError/);
assert.match(supportOperationsPanel, /labels\.proactiveError/);
assert.match(supportOperationsPanel, /labels\.triageError/);
assert.match(supportOperationsPanel, /labels\.retry/);
assert.match(supportOperationsPanel, /if \(!res\.ok\)/);
assert.match(supportAiEnginePanel, /labels\.loadError/);
assert.match(supportAiEnginePanel, /labels\.approveError/);
assert.match(supportAiEnginePanel, /labels\.sendError/);
assert.match(supportAiEnginePanel, /labels\.retry/);
assert.match(supportAiEnginePanel, /if \(!res\.ok\)/);
assert.doesNotMatch(supportOperationsPanel, /accountProfile\.saveError/);
assert.doesNotMatch(supportAiEnginePanel, /accountProfile\.saveError/);
assert.doesNotMatch(supportAiEnginePanel, /labels\.saveError/);

const supportOperationsPage = readFileSync(
  join(process.cwd(), "app/app/settings/support-operations/page.tsx"),
  "utf8",
);
const supportAiEnginePage = readFileSync(
  join(process.cwd(), "app/app/support-ai-engine/page.tsx"),
  "utf8",
);
assert.match(supportOperationsPage, /supportOperations\.loadError/);
assert.match(supportOperationsPage, /supportOperations\.saveError/);
assert.match(supportOperationsPage, /supportOperations\.proactiveError/);
assert.match(supportOperationsPage, /supportOperations\.triageError/);
assert.match(supportOperationsPage, /"support"/);
assert.doesNotMatch(supportOperationsPage, /supportRequests\.loadErrorTitle/);
assert.doesNotMatch(supportOperationsPage, /accountProfile\.saveError/);
assert.match(supportAiEnginePage, /supportAiEngine\.loadError/);
assert.match(supportAiEnginePage, /supportAiEngine\.approveError/);
assert.match(supportAiEnginePage, /supportAiEngine\.sendError/);
assert.match(supportAiEnginePage, /"support"/);
assert.doesNotMatch(supportAiEnginePage, /supportRequests\.loadErrorTitle/);
assert.doesNotMatch(supportAiEnginePage, /accountProfile\.saveError/);

const supportCopyEn = readFileSync(join(process.cwd(), "locales/en/customer-app/support.json"), "utf8");
const supportCopyNo = readFileSync(join(process.cwd(), "locales/no/customer-app/support.json"), "utf8");
assert.match(supportCopyEn, /Support operations could not be loaded/);
assert.match(supportCopyEn, /The draft could not be approved/);
assert.match(supportCopyEn, /The case assessment could not be completed/);
assert.match(supportCopyEn, /Business DNA could not be loaded/);
assert.match(supportCopyEn, /Employee knowledge settings could not be saved/);
assert.match(supportCopyEn, /The case could not be closed/);
assert.match(supportCopyEn, /The case could not be reopened/);
assert.match(supportCopyNo, /Supportoperasjoner kunne ikke lastes/);
assert.match(supportCopyNo, /Saksvurderingen kunne ikke fullføres/);
assert.match(supportCopyNo, /ForretningsDNA kunne ikke lastes/);
assert.match(supportCopyNo, /Innstillingene for ansattkunnskap kunne ikke lagres/);
assert.match(supportCopyNo, /Saken kunne ikke lukkes/);
assert.match(supportCopyNo, /Saken kunne ikke gjenåpnes/);
assert.doesNotMatch(supportCopyEn, /Customer service cases could not be loaded/);
assert.doesNotMatch(supportCopyNo, /Kundeservicesakene kunne ikke lastes/);

for (const locale of ["en", "no", "sv", "da", "es", "pl", "uk"]) {
  const supportCopy = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/customer-app/support.json`), "utf8"),
  ) as {
    supportOperations: Record<string, string>;
    supportAiEngine: Record<string, string>;
    businessDna: Record<string, string>;
    employeeKnowledge: Record<string, string>;
    supportRequestActions: Record<string, string>;
    supportAssistantActions: Record<string, string>;
  };
  for (const value of [
    ...Object.values(supportCopy.supportOperations),
    ...Object.values(supportCopy.supportAiEngine),
    ...Object.values(supportCopy.businessDna),
    ...Object.values(supportCopy.employeeKnowledge),
    ...Object.values(supportCopy.supportRequestActions),
    ...Object.values(supportCopy.supportAssistantActions),
  ]) {
    assert.equal(typeof value, "string");
    assert.ok(value.length > 0);
    assert.doesNotMatch(value, /[Tt]riage|triaje|triażu|тріаж|трієт/);
  }
}

const businessDnaPanel = readFileSync(
  join(process.cwd(), "components/app/settings/BusinessDnaAdminPanel.tsx"),
  "utf8",
);
const businessDnaPage = readFileSync(
  join(process.cwd(), "app/app/settings/business-dna/page.tsx"),
  "utf8",
);
const employeeKnowledgePanel = readFileSync(
  join(process.cwd(), "components/app/settings/EmployeeKnowledgeAdminPanel.tsx"),
  "utf8",
);
const employeeKnowledgePage = readFileSync(
  join(process.cwd(), "app/app/settings/employee-knowledge/page.tsx"),
  "utf8",
);
const kompisBedriftKnowledgePage = readFileSync(
  join(process.cwd(), "app/app/kompis-bedrift/knowledge/page.tsx"),
  "utf8",
);
assert.match(businessDnaPanel, /labels\.loadError/);
assert.match(businessDnaPanel, /labels\.saveError/);
assert.match(businessDnaPanel, /labels\.seedError/);
assert.match(businessDnaPanel, /labels\.approveError/);
assert.match(businessDnaPanel, /labels\.emailTestError/);
assert.match(businessDnaPanel, /labels\.retry/);
assert.match(businessDnaPanel, /if \(!res\.ok\)/);
assert.match(businessDnaPanel, /if \(!analyzeRes\.ok\)/);
assert.match(businessDnaPanel, /if \(!draftRes\.ok\)/);
assert.match(businessDnaPage, /businessDna\.loadError/);
assert.match(businessDnaPage, /businessDna\.saveError/);
assert.match(businessDnaPage, /"support"/);
assert.match(employeeKnowledgePanel, /labels\.workspace\.saveError/);
assert.match(employeeKnowledgePanel, /labels\.workspace\.askError/);
assert.match(employeeKnowledgePanel, /labels\.workspace\.searchError/);
assert.match(employeeKnowledgePanel, /labels\.workspace\.approveError/);
assert.match(employeeKnowledgePanel, /if \(!res\.ok\)/);
assert.match(employeeKnowledgePage, /"support"/);
assert.match(kompisBedriftKnowledgePage, /"support"/);

const businessDnaProfileRoute = readFileSync(
  join(process.cwd(), "app/api/business-dna/profile/route.ts"),
  "utf8",
);
const businessDnaWorkflowsRoute = readFileSync(
  join(process.cwd(), "app/api/business-dna/workflows/route.ts"),
  "utf8",
);
const businessDnaHealthRoute = readFileSync(
  join(process.cwd(), "app/api/business-dna/health/route.ts"),
  "utf8",
);
const businessDnaEscalationRoute = readFileSync(
  join(process.cwd(), "app/api/business-dna/escalation-rules/route.ts"),
  "utf8",
);
const businessDnaTemplateIdRoute = readFileSync(
  join(process.cwd(), "app/api/business-dna/templates/[id]/route.ts"),
  "utf8",
);
const employeeKnowledgeRoute = readFileSync(
  join(process.cwd(), "app/api/employee-knowledge/route.ts"),
  "utf8",
);
const employeeKnowledgeAskRoute = readFileSync(
  join(process.cwd(), "app/api/employee-knowledge/ask/route.ts"),
  "utf8",
);
const employeeKnowledgeSearchRoute = readFileSync(
  join(process.cwd(), "app/api/employee-knowledge/search/route.ts"),
  "utf8",
);
const employeeKnowledgeItemsRoute = readFileSync(
  join(process.cwd(), "app/api/employee-knowledge/knowledge/route.ts"),
  "utf8",
);
const employeeKnowledgeHealthRoute = readFileSync(
  join(process.cwd(), "app/api/employee-knowledge/health/route.ts"),
  "utf8",
);
for (const source of [
  businessDnaProfileRoute,
  businessDnaWorkflowsRoute,
  businessDnaHealthRoute,
  businessDnaEscalationRoute,
  businessDnaTemplateIdRoute,
  employeeKnowledgeRoute,
  employeeKnowledgeAskRoute,
  employeeKnowledgeSearchRoute,
  employeeKnowledgeItemsRoute,
  employeeKnowledgeHealthRoute,
]) {
  assert.doesNotMatch(source, /error: error\.message/);
  assert.doesNotMatch(source, /error: profileError\.message/);
  assert.doesNotMatch(source, /error: settingsError\.message/);
  assert.doesNotMatch(source, /error: centerError\.message/);
  assert.doesNotMatch(source, /error: message/);
  assert.doesNotMatch(source, /Unknown action/);
  assert.doesNotMatch(source, /Question required/);
  assert.doesNotMatch(source, /Query required/);
  assert.doesNotMatch(source, /request failed/);
  assert.doesNotMatch(source, /create failed/);
  assert.doesNotMatch(source, /update failed/);
  assert.doesNotMatch(source, /action failed/);
}
assert.match(businessDnaProfileRoute, /read_failed/);
assert.match(businessDnaProfileRoute, /action_failed/);
assert.match(employeeKnowledgeAskRoute, /question_required/);
assert.match(employeeKnowledgeSearchRoute, /query_required/);

const agent3Evidence = readFileSync(
  join(process.cwd(), "docs/platform/AIPIFY_AGENT_3_V7_SUPPORT_MESSAGES_KC_GLC_EVIDENCE.text"),
  "utf8",
);
assert.match(
  agent3Evidence,
  /Unmatched or omitted organization knowledge search still delivers/,
);
assert.doesNotMatch(
  agent3Evidence,
  /Unmatched organization knowledge search still fail-closes on current main/,
);

console.log("knowledge-center-kompis.test.ts: ok");
