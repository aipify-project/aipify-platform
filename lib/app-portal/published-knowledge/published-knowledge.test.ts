import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  isAppPublishedKnowledgeArticleEligible,
  pickPublishedKnowledgeLocale,
  resolvePublishedKnowledgeLocale,
} from "./eligibility";
import {
  markPublishedKnowledgeItemLocale,
  markPublishedKnowledgeListLocale,
  parseAppPublishedKnowledgeList,
} from "./parse";
import { isMissingPublishedKnowledgeContract } from "./rpc-error";
import { CUSTOMER_ACTIVE_LOCALE_ORDER } from "@/lib/i18n/customer-active-locale-registry";

const parsed = parseAppPublishedKnowledgeList({
  found: true,
  locale: "no",
  total: 1,
  limit: 20,
  offset: 0,
  categories: [{ key: "support", count: 1 }],
  items: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      title: "Kontakt kundeservice",
      slug: "contact-support-no",
      summary: "Slik oppretter du en sak.",
      locale: "no",
      category_key: "support",
      translation_missing: false,
    },
  ],
});
assert.equal(parsed.items.length, 1);
assert.equal(parsed.categories[0]?.key, "support");
assert.equal(
  markPublishedKnowledgeItemLocale(
    {
      id: "11111111-1111-4111-8111-111111111111",
      title: "Contact support",
      slug: "contact-support-en",
      summary: "How to open a case.",
      locale: "en",
      category_key: "support",
      subcategory_key: null,
      external_id: null,
      published_at: null,
      updated_at: null,
      translation_missing: false,
      original_locale: "en",
    },
    "no",
  ).translation_missing,
  true,
);
assert.equal(
  markPublishedKnowledgeListLocale(parsed, "no").items[0]?.translation_missing,
  false,
);
assert.equal(
  markPublishedKnowledgeItemLocale(
    {
      id: "11111111-1111-4111-8111-111111111111",
      title: "Kontakt kundeservice",
      slug: "contact-support-no",
      summary: "Slik oppretter du en sak.",
      locale: "nb-NO",
      category_key: "support",
      subcategory_key: null,
      external_id: null,
      published_at: null,
      updated_at: null,
      translation_missing: false,
      original_locale: "nb-NO",
    },
    "no",
  ).translation_missing,
  false,
);

const appFaq = readFileSync(
  join(process.cwd(), "components/app/app-portal/AppPortalKnowledgePanel.tsx"),
  "utf8",
);
assert.doesNotMatch(appFaq, /APP_PORTAL_FAQ_ARTICLES/);
assert.match(appFaq, /\/api\/app-portal\/knowledge/);
assert.match(appFaq, /labels.loadMore/);
assert.match(appFaq, /dispatchOpenKompis/);
assert.match(appFaq, /labels.askCompanion/);
assert.match(appFaq, /companionPromptForArticle/);
assert.match(appFaq, /\$\{labels\.askCompanion\}: \$\{labels\.title\}/);
assert.match(appFaq, /fetchClientActiveLocales/);
assert.match(appFaq, /labels\.languages/);
assert.match(appFaq, /params\.set\("locale", contentLocale\)/);
const appArticle = readFileSync(
  join(process.cwd(), "components/app/support/AppKnowledgeArticlePanel.tsx"),
  "utf8",
);
assert.match(appArticle, /HomeKompisHelpButton/);
assert.match(appArticle, /query=\{`\$\{labels\.askCompanion\}: \$\{article\.title\}`\}/);
const gettingStarted = readFileSync(
  join(process.cwd(), "components/app/app-portal/GettingStartedPanel.tsx"),
  "utf8",
);
assert.match(gettingStarted, /HomeKompisHelpButton/);
assert.match(gettingStarted, /query=\{`\$\{labels\.askKompis\}: \$\{labels\.title\}`\}/);
assert.doesNotMatch(appFaq, /openCompanion\(labels\.askCompanion\)/);
assert.doesNotMatch(appFaq, /useOptionalCompanionExperience/);
assert.doesNotMatch(appFaq, /APP_PORTAL_FAQ_ARTICLES/);

const listRoute = readFileSync(
  join(process.cwd(), "app/api/app-portal/knowledge/route.ts"),
  "utf8",
);
const articleRoute = readFileSync(
  join(process.cwd(), "app/api/app-portal/knowledge/[id]/route.ts"),
  "utf8",
);
assert.match(listRoute, /listPublishedAppKnowledgeFromCore/);
assert.match(articleRoute, /getPublishedAppKnowledgeArticleFromCore/);
assert.match(listRoute, /getLocale/);
assert.match(articleRoute, /getLocale/);
assert.match(listRoute, /matchCustomerActiveLocale/);
assert.match(articleRoute, /matchCustomerActiveLocale/);
assert.doesNotMatch(listRoute, /\?\? "en"/);
assert.doesNotMatch(articleRoute, /\?\? "en"/);
assert.equal(resolvePublishedKnowledgeLocale("nb-NO"), "no");
assert.equal(resolvePublishedKnowledgeLocale("en-US"), "en");
assert.equal(resolvePublishedKnowledgeLocale("fr-FR"), null);
assert.doesNotMatch(listRoute, /public_aipify/);
assert.doesNotMatch(articleRoute, /public_aipify/);
assert.equal(
  isMissingPublishedKnowledgeContract(
    "Could not find the function public.list_app_portal_published_knowledge",
  ),
  true,
);
assert.equal(
  isMissingPublishedKnowledgeContract('relation "filtered" does not exist'),
  false,
);
assert.equal(
  isMissingPublishedKnowledgeContract(
    "function public.list_app_portal_published_knowledge(text, text, text, integer, integer) does not exist",
  ),
  true,
);

assert.equal(
  isAppPublishedKnowledgeArticleEligible({
    workflow_status: "published",
    audiences: ["app_customer"],
    audience_classification_status: "classified",
    visibility_purposes: ["faq_display"],
    program_scope: null,
  }),
  true,
);
assert.equal(
  isAppPublishedKnowledgeArticleEligible({
    workflow_status: "published",
    audiences: ["public_aipify"],
    audience_classification_status: "classified",
    visibility_purposes: ["faq_display"],
    program_scope: null,
  }),
  false,
);
assert.equal(
  isAppPublishedKnowledgeArticleEligible({
    workflow_status: "published",
    audiences: ["app_customer", "public_aipify"],
    audience_classification_status: "classified",
    visibility_purposes: ["faq_display"],
    program_scope: null,
  }),
  false,
);
assert.equal(
  isAppPublishedKnowledgeArticleEligible({
    workflow_status: "published",
    audiences: ["app_customer", "platform_admin"],
    audience_classification_status: "classified",
    visibility_purposes: ["faq_display"],
    program_scope: null,
  }),
  false,
);
assert.equal(
  pickPublishedKnowledgeLocale(
    [
      {
        id: "en",
        title: "EN",
        slug: "en",
        summary: "",
        locale: "en",
        category_key: "support",
        subcategory_key: null,
        external_id: "faq-1",
        published_at: null,
        updated_at: "2026-01-01",
        audiences: ["app_customer"],
        audience_classification_status: "classified",
        visibility_purposes: ["faq_display"],
        program_scope: null,
        workflow_status: "published",
      },
      {
        id: "sv",
        title: "SV",
        slug: "sv",
        summary: "",
        locale: "sv",
        category_key: "support",
        subcategory_key: null,
        external_id: "faq-1",
        published_at: null,
        updated_at: "2026-01-02",
        audiences: ["app_customer"],
        audience_classification_status: "classified",
        visibility_purposes: ["faq_display"],
        program_scope: null,
        workflow_status: "published",
      },
    ],
    "no",
  )?.locale,
  "sv",
);
assert.equal(
  pickPublishedKnowledgeLocale(
    [
      {
        id: "no",
        title: "NO",
        slug: "no",
        summary: "",
        locale: "no",
        category_key: "support",
        subcategory_key: null,
        external_id: "faq-1",
        published_at: null,
        updated_at: "2026-01-01",
        audiences: ["app_customer"],
        audience_classification_status: "classified",
        visibility_purposes: ["faq_display"],
        program_scope: null,
        workflow_status: "published",
      },
      {
        id: "en",
        title: "EN",
        slug: "en",
        summary: "",
        locale: "en",
        category_key: "support",
        subcategory_key: null,
        external_id: "faq-1",
        published_at: null,
        updated_at: "2026-01-03",
        audiences: ["app_customer"],
        audience_classification_status: "classified",
        visibility_purposes: ["faq_display"],
        program_scope: null,
        workflow_status: "published",
      },
    ],
    "sv",
  )?.locale,
  "en",
);
assert.equal(
  pickPublishedKnowledgeLocale(
    [
      {
        id: "no",
        title: "NO",
        slug: "no",
        summary: "",
        locale: "no",
        category_key: "support",
        subcategory_key: null,
        external_id: "faq-1",
        published_at: null,
        updated_at: "2026-01-01",
        audiences: ["app_customer"],
        audience_classification_status: "classified",
        visibility_purposes: ["faq_display"],
        program_scope: null,
        workflow_status: "published",
      },
      {
        id: "en",
        title: "EN",
        slug: "en",
        summary: "",
        locale: "en",
        category_key: "support",
        subcategory_key: null,
        external_id: "faq-1",
        published_at: null,
        updated_at: "2026-01-03",
        audiences: ["app_customer"],
        audience_classification_status: "classified",
        visibility_purposes: ["faq_display"],
        program_scope: null,
        workflow_status: "published",
      },
    ],
    "nb-NO",
  )?.locale,
  "no",
);
assert.equal(parseAppPublishedKnowledgeList({ found: true, items: [] }).locale, "");

const decision = readFileSync(
  join(process.cwd(), "docs/platform/sql-candidates/20261220181000_app_support_access_without_paid_license_v1.sql"),
  "utf8",
);
assert.match(decision, /_app_resolve_customer_tenant_for_auth/);
assert.doesNotMatch(decision, /_apsf260_require_app_access\(\)/);
assert.match(decision, /suspended/);

const knowledgeSql = readFileSync(
  join(process.cwd(), "docs/platform/sql-candidates/20261220182000_app_published_knowledge_reader_v1.sql"),
  "utf8",
);
assert.match(knowledgeSql, /app_customer/);
assert.match(knowledgeSql, /faq_display/);
assert.match(knowledgeSql, /classified/);
assert.doesNotMatch(knowledgeSql, /public_aipify/);

const knowledgeRepairSql = readFileSync(
  join(
    process.cwd(),
    "docs/platform/sql-candidates/20261221011500_app_published_knowledge_reader_v1_cte_repair.sql",
  ),
  "utf8",
);
assert.match(knowledgeRepairSql, /app_customer/);
assert.match(knowledgeRepairSql, /public_aipify/);
assert.match(knowledgeRepairSql, /into v_total, v_items, v_categories/);

const articlePage = readFileSync(
  join(process.cwd(), "app/app/support/knowledge/[id]/page.tsx"),
  "utf8",
);
assert.doesNotMatch(articlePage, /getPublicKnowledgeArticle|marketingArticle/);
assert.match(articlePage, /renderAppPortalKnowledgePage/);

const companionOverlay = readFileSync(
  join(process.cwd(), "lib/app-portal/published-knowledge/companion.ts"),
  "utf8",
);
const companionTurn = readFileSync(
  join(process.cwd(), "lib/app/companion/chat-queue/execute-turn.ts"),
  "utf8",
);
const supportAssistantSearch = readFileSync(
  join(process.cwd(), "app/api/aipify/support-assistant/search/route.ts"),
  "utf8",
);
assert.match(companionOverlay, /listPublishedAppKnowledgeFromCore/);
assert.doesNotMatch(companionOverlay, /APP_PORTAL_FAQ_ARTICLES|public_aipify/);
assert.match(companionTurn, /overlayPublishedAppKnowledgeAnswer/);
assert.match(supportAssistantSearch, /overlayPublishedAppKnowledgeAnswer/);
assert.match(companionOverlay, /\/app\/support\/knowledge\//);
assert.match(
  readFileSync(join(process.cwd(), "lib/companion-platform-knowledge/route-registry.ts"), "utf8"),
  /\/app\/support\/requests\?new=1/,
);

for (const locale of CUSTOMER_ACTIVE_LOCALE_ORDER) {
  const dict = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/customer-app/portalStructure.json`), "utf8"),
  ) as { portalStructure: { knowledge: Record<string, unknown> } };
  const knowledge = dict.portalStructure.knowledge;
  for (const key of [
    "title",
    "subtitle",
    "searchPlaceholder",
    "search",
    "categoriesHeading",
    "allCategories",
    "emptyTitle",
    "emptyBody",
    "loadErrorTitle",
    "loadErrorBody",
    "loadErrorPermission",
    "retry",
    "missingTranslation",
    "originalMarked",
    "footer",
    "askCompanion",
    "contactSupport",
    "back",
    "missingArticle",
    "loadMore",
    "openArticle",
  ]) {
    assert.equal(typeof knowledge[key], "string", `${locale}.${key}`);
    assert.ok(String(knowledge[key]).length > 1, `${locale}.${key}`);
  }
}

for (const locale of CUSTOMER_ACTIVE_LOCALE_ORDER) {
  const core = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/customer-app/core.json`), "utf8"),
  ) as { businessPackLanguage?: { languages?: string } };
  assert.equal(typeof core.businessPackLanguage?.languages, "string", `${locale}.languages`);
  assert.ok(String(core.businessPackLanguage?.languages).length > 1, `${locale}.languages`);
}

const noKnowledge = JSON.parse(
  readFileSync(join(process.cwd(), "locales/no/customer-app/portalStructure.json"), "utf8"),
) as { portalStructure: { knowledge: Record<string, string> } };
assert.equal(noKnowledge.portalStructure.knowledge.title, "Aipify kunnskapssenter");
const noFaq = JSON.parse(
  readFileSync(join(process.cwd(), "locales/no/customer-app/portalStructure.json"), "utf8"),
) as { portalStructure: { faq: Record<string, string>; faqAnswers: Record<string, string> } };
assert.equal(noFaq.portalStructure.faq.whatIsAipify, "Hva er Aipify?");
assert.equal(noFaq.portalStructure.faq.contactSupport, "Hvordan kontakter jeg kundeservice?");
assert.doesNotMatch(noFaq.portalStructure.faqAnswers["contact-support"], /Contact Support/);
for (const locale of ["sv", "da", "pl", "uk", "es"]) {
  const dict = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/customer-app/portalStructure.json`), "utf8"),
  ) as { portalStructure: { faq?: Record<string, string> } };
  assert.ok(dict.portalStructure.faq?.whatIsAipify, locale);
  assert.notEqual(dict.portalStructure.faq?.whatIsAipify, "What is Aipify?", locale);
}
assert.equal(noKnowledge.portalStructure.knowledge.searchPlaceholder, "Hva trenger du hjelp med?");
assert.equal(
  noKnowledge.portalStructure.knowledge.footer,
  "Fant du ikke svaret? Kompis hjelper deg videre, eller du kan kontakte kundeservice.",
);

const localeHelp = {
  no: {
    assistant: "Kompis",
    history: "Kundeservicehistorikk",
    gettingStartedLoading: "Aipify forbereder oppsettet av arbeidsområdet ditt…",
  },
  sv: {
    assistant: "Kompis",
    history: "Kundservicehistorik",
    gettingStartedLoading: "Aipify förbereder uppsättningen av din arbetsplats…",
  },
  da: {
    assistant: "Kompis",
    history: "Kundeservicehistorik",
    gettingStartedLoading: "Aipify forbereder opsætningen af dit arbejdsområde…",
  },
  pl: {
    assistant: "Buddy",
    history: "Historia obsługi klienta",
    gettingStartedLoading: "Aipify przygotowuje konfigurację przestrzeni roboczej…",
  },
  uk: {
    assistant: "Buddy",
    history: "Історія служби підтримки",
    gettingStartedLoading: "Aipify готує налаштування робочого простору…",
  },
  es: {
    assistant: "Buddy",
    history: "Historial de atención al cliente",
    gettingStartedLoading: "Aipify está preparando la configuración de tu espacio de trabajo…",
  },
} as const;

for (const [locale, expected] of Object.entries(localeHelp)) {
  const dict = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/customer-app/portalStructure.json`), "utf8"),
  ) as {
    portalStructure: {
      supportAssistant: { title: string; subtitle: string };
      supportHistory: { title: string; breadcrumbSupport: string };
      gettingStarted: { loading: string; breadcrumbSupport: string; tasks: { supportAssistant: string } };
      pages?: { supportHistory?: { subtitle?: string } };
    };
  };
  assert.equal(dict.portalStructure.supportAssistant.title, expected.assistant, locale);
  assert.notEqual(dict.portalStructure.supportAssistant.title, "Support Assistant", locale);
  assert.equal(dict.portalStructure.supportHistory.title, expected.history, locale);
  assert.doesNotMatch(dict.portalStructure.supportHistory.breadcrumbSupport, /^Support$/);
  assert.equal(dict.portalStructure.gettingStarted.loading, expected.gettingStartedLoading, locale);
  assert.doesNotMatch(dict.portalStructure.gettingStarted.breadcrumbSupport, /^Support$/);
  assert.doesNotMatch(dict.portalStructure.gettingStarted.tasks.supportAssistant, /Support Assistant/);
  if (dict.portalStructure.pages?.supportHistory?.subtitle) {
    assert.notEqual(
      dict.portalStructure.pages.supportHistory.subtitle,
      "Previous support requests and resolutions.",
      locale,
    );
  }
}

const noPortal = JSON.parse(
  readFileSync(join(process.cwd(), "locales/no/customer-app/portalStructure.json"), "utf8"),
) as {
  portalStructure: {
    dashboard: { notifications: string; plan: string };
    navGroups: { intelligence: string };
    customerAcademy: { sections: { knowledgeCenter: string } };
  };
};
assert.equal(noPortal.portalStructure.dashboard.notifications, "Varsler");
assert.equal(noPortal.portalStructure.dashboard.plan, "Pakke");
assert.equal(noPortal.portalStructure.navGroups.intelligence, "Innsikt");
assert.equal(noPortal.portalStructure.customerAcademy.sections.knowledgeCenter, "Kunnskapssenter");

const ukPortal = JSON.parse(
  readFileSync(join(process.cwd(), "locales/uk/customer-app/portalStructure.json"), "utf8"),
) as { portalStructure: { navGroups: { intelligence: string }; supportRequests: { back: string } } };
assert.equal(ukPortal.portalStructure.navGroups.intelligence, "Інтелект");
assert.equal(ukPortal.portalStructure.supportRequests.back, "Назад");
assert.doesNotMatch(JSON.stringify(ukPortal), /[\u4e00-\u9fff]/);

const noShell = JSON.parse(readFileSync(join(process.cwd(), "locales/no/shell.json"), "utf8")) as {
  commandBar: { actions: { searchKnowledgeCenter: string } };
};
assert.equal(noShell.commandBar.actions.searchKnowledgeCenter, "Søk i kunnskapssenteret");
console.log("published knowledge pass");
