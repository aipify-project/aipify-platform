import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  isDynamicActiveLocaleCatalogSource,
  listActiveLocaleIds,
  mergeLocaleRegistryOptions,
  metadataLocalesFromActiveLocaleRpc,
} from "./active-locale-catalog";
import { assertLocaleAllowedForFaq, listAuthoritativeEnabledLocalesForFaq } from "@/lib/platform-kompis/locale-contract";

test("activated metadata language appears in the GLC catalog without a hardcoded seven-language list", () => {
  const options = mergeLocaleRegistryOptions(
    metadataLocalesFromActiveLocaleRpc({
      languages: [
        {
          locale_id: "de",
          bcp47: "de-DE",
          display_name: "German",
          native_name: "Deutsch",
          status: "published",
          customer_active: true,
          public_enabled: false,
        },
      ],
    }),
  );
  const ids = listActiveLocaleIds(options);
  assert.ok(ids.includes("de"));
  assert.ok(ids.includes("no"));
  assert.ok(ids.includes("en"));
  assert.ok(listAuthoritativeEnabledLocalesForFaq(options).includes("de"));
  assert.equal(assertLocaleAllowedForFaq("de", options), true);
  assert.equal(assertLocaleAllowedForFaq("de"), false);
});

test("inactive metadata language stays out of course and marketing selectors", () => {
  const options = mergeLocaleRegistryOptions(
    metadataLocalesFromActiveLocaleRpc({
      languages: [
        {
          locale_id: "de",
          display_name: "German",
          native_name: "Deutsch",
          status: "draft",
          customer_active: false,
        },
      ],
    }),
  );
  assert.equal(listActiveLocaleIds(options).includes("de"), false);
});

test("empty durable language list is not dynamic Global Language Center proof", () => {
  const emptyRpc = metadataLocalesFromActiveLocaleRpc({
    languages: [],
    source: "global_language_center",
  });
  assert.equal(emptyRpc.length, 0);
  assert.equal(isDynamicActiveLocaleCatalogSource("bootstrap"), false);
  assert.equal(isDynamicActiveLocaleCatalogSource("customer_active_rpc"), true);
  const fallbackIds = listActiveLocaleIds(mergeLocaleRegistryOptions(emptyRpc));
  assert.ok(fallbackIds.includes("en"));
  assert.equal(fallbackIds.includes("de"), false);
});

test("Studio, marketing, and Knowledge Center language routes load Global Language Center metadata", () => {
  const files = [
    "app/api/academy-studio/languages/route.ts",
    "app/api/academy-studio/overview/route.ts",
    "app/api/academy-studio/actions/route.ts",
    "app/api/global-language-center/active-locales/route.ts",
    "lib/global-language-center/load-active-locales.ts",
    "app/api/platform-knowledge-evolution/actions/route.ts",
    "app/api/platform-knowledge-evolution/locales/route.ts",
    "components/partners-portal/CertifiedSalesPartnerEmailTemplatesPanel.tsx",
    "components/partners-portal/CertifiedSalesPartnerMarketingCenter.tsx",
    "components/app/sales-partner-commercial/SalesPartnerEmailTemplatesAdminPanel.tsx",
    "components/app/sales-partner-commercial/SalesPartnerRecruitmentSettingsPanel.tsx",
    "components/app/sales-partner-commercial/SalesPartnerBrandingSettingsPanel.tsx",
    "components/app/app-portal/AppPortalKnowledgePanel.tsx",
    "lib/global-language-center/fetch-active-locales-client.ts",
  ];
  for (const file of files) {
    const source = readFileSync(join(process.cwd(), file), "utf8");
    assert.match(
      source,
      /loadAuthoritativeActiveLocales|\/api\/global-language-center\/active-locales|fetchClientActiveLocales/,
      file,
    );
  }
  const activeLocalesRoute = readFileSync(
    join(process.cwd(), "app/api/global-language-center/active-locales/route.ts"),
    "utf8",
  );
  assert.match(activeLocalesRoute, /dynamic_catalog: loaded\.dynamicCatalog/);
  assert.match(activeLocalesRoute, /bootstrap_fallback/);
  assert.match(activeLocalesRoute, /read_failed/);
  assert.doesNotMatch(activeLocalesRoute, /Failed to load languages/);
  assert.doesNotMatch(activeLocalesRoute, /Unauthorized/);
  const knowledgeLocalesRoute = readFileSync(
    join(process.cwd(), "app/api/platform-knowledge-evolution/locales/route.ts"),
    "utf8",
  );
  assert.match(knowledgeLocalesRoute, /error: "unauthorized"/);
  assert.match(knowledgeLocalesRoute, /error: "forbidden"/);
  assert.doesNotMatch(knowledgeLocalesRoute, /Unauthorized/);
  assert.doesNotMatch(knowledgeLocalesRoute, /Forbidden/);
  const privilegedPlatformGuard = readFileSync(
    join(process.cwd(), "lib/auth/platform-server-access.ts"),
    "utf8",
  );
  assert.match(privilegedPlatformGuard, /error: "unauthorized"/);
  assert.match(privilegedPlatformGuard, /error: "forbidden"/);
  assert.doesNotMatch(privilegedPlatformGuard, /error: "Unauthorized"/);
  assert.doesNotMatch(privilegedPlatformGuard, /error: "Forbidden"/);
  const academyLanguagesRoute = readFileSync(
    join(process.cwd(), "app/api/academy-studio/languages/route.ts"),
    "utf8",
  );
  assert.match(academyLanguagesRoute, /dynamic_catalog: loaded\.dynamicCatalog/);
  assert.match(academyLanguagesRoute, /bootstrap_fallback/);
  assert.match(academyLanguagesRoute, /error: "unauthorized"/);
  assert.match(academyLanguagesRoute, /error: "read_failed"/);
  assert.doesNotMatch(academyLanguagesRoute, /Unauthorized/);
  assert.doesNotMatch(academyLanguagesRoute, /Failed to load languages/);
  const emailStudioPanel = readFileSync(
    join(
      process.cwd(),
      "components/app/sales-partner-commercial/SalesPartnerEmailTemplatesAdminPanel.tsx",
    ),
    "utf8",
  );
  assert.doesNotMatch(emailStudioPanel, /defaultSubject\.en/);
  assert.doesNotMatch(emailStudioPanel, /defaultIntro\.en/);
  assert.doesNotMatch(emailStudioPanel, /programLocales: branding\?\.programLocales \?\? \["en"\]/);
  assert.doesNotMatch(emailStudioPanel, /defaultLocale: branding\?\.defaultLocale \?\? "en"/);
  assert.match(emailStudioPanel, /studio\.missingTranslation/);
  const brandingPanel = readFileSync(
    join(
      process.cwd(),
      "components/app/sales-partner-commercial/SalesPartnerBrandingSettingsPanel.tsx",
    ),
    "utf8",
  );
  assert.doesNotMatch(brandingPanel, /CORE_LOCALES/);
  assert.doesNotMatch(brandingPanel, /defaultLocale: "en"/);
  const brandingLogoRoute = readFileSync(
    join(process.cwd(), "app/api/app/sales-partner/branding/logo/route.ts"),
    "utf8",
  );
  assert.doesNotMatch(brandingLogoRoute, /program_locales \?\? \["en"\]/);
  assert.match(brandingLogoRoute, /defaultSalesPartnerWhiteLabel\(\)\.programLocales/);
  assert.doesNotMatch(brandingLogoRoute, /default_locale \?\? "en"/);
  assert.match(brandingLogoRoute, /missing_locale_copy/);
  const platformEmailStudio = readFileSync(
    join(process.cwd(), "components/platform/communications/PlatformEmailStudioWorkspace.tsx"),
    "utf8",
  );
  const packLanguageParse = readFileSync(
    join(process.cwd(), "lib/aipify/business-pack-language-engine/parse.ts"),
    "utf8",
  );
  const packLanguagePanel = readFileSync(
    join(
      process.cwd(),
      "components/app/business-pack-language-engine/BusinessPackLanguageCenterPanel.tsx",
    ),
    "utf8",
  );
  assert.doesNotMatch(packLanguageParse, /default_language \?\? "en"/);
  assert.doesNotMatch(packLanguageParse, /default_language_label \?\? "English"/);
  assert.doesNotMatch(packLanguagePanel, /\?\? "English"/);
  assert.match(packLanguagePanel, /HomeKompisHelpButton/);
  assert.doesNotMatch(packLanguagePanel, /body\.error/);
  const packLanguageCenterRoute = readFileSync(
    join(process.cwd(), "app/api/aipify/business-pack-language-engine/center/route.ts"),
    "utf8",
  );
  const packLanguageActionRoute = readFileSync(
    join(process.cwd(), "app/api/aipify/business-pack-language-engine/action/route.ts"),
    "utf8",
  );
  const languageAdministrationRoute = readFileSync(
    join(process.cwd(), "app/api/super-portal/language-administration/route.ts"),
    "utf8",
  );
  assert.match(packLanguageCenterRoute, /error: "unauthorized"/);
  assert.match(packLanguageCenterRoute, /error: "read_failed"/);
  assert.doesNotMatch(packLanguageCenterRoute, /Unauthorized/);
  assert.doesNotMatch(packLanguageCenterRoute, /Failed to load language center/);
  assert.match(packLanguageActionRoute, /error: "action_failed"/);
  assert.doesNotMatch(packLanguageActionRoute, /error: message/);
  assert.match(languageAdministrationRoute, /error: "unauthorized"/);
  assert.match(languageAdministrationRoute, /error: "forbidden"/);
  assert.match(languageAdministrationRoute, /error: "read_failed"/);
  assert.match(languageAdministrationRoute, /error: "action_failed"/);
  assert.doesNotMatch(languageAdministrationRoute, /Unauthorized/);
  assert.doesNotMatch(languageAdministrationRoute, /mapSuperPortalDashboardAccessToResponse/);
  assert.doesNotMatch(languageAdministrationRoute, /Failed to load language administration/);
  assert.doesNotMatch(languageAdministrationRoute, /error: error\.message/);
  assert.match(platformEmailStudio, /fetchClientActiveLocales/);
  assert.doesNotMatch(platformEmailStudio, /locale === "no"/);
  const platformEmailStudioSession = readFileSync(
    join(process.cwd(), "lib/email-studio/platform-workspace.ts"),
    "utf8",
  );
  assert.doesNotMatch(
    platformEmailStudioSession,
    /supportedEmailStudioLocales\(\)\.includes\(input\.locale as Locale\)/,
  );
});
