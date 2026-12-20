import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseAppPublishedKnowledgeList } from "./parse";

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

const appFaq = readFileSync(
  join(process.cwd(), "components/app/app-portal/AppPortalKnowledgePanel.tsx"),
  "utf8",
);
assert.doesNotMatch(appFaq, /APP_PORTAL_FAQ_ARTICLES/);
assert.match(appFaq, /\/api\/app-portal\/knowledge/);
assert.match(appFaq, /labels.loadMore/);
assert.match(appFaq, /dispatchOpenKompis/);
assert.doesNotMatch(appFaq, /useOptionalCompanionExperience/);
assert.doesNotMatch(appFaq, /APP_PORTAL_FAQ_ARTICLES/);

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

const articlePage = readFileSync(
  join(process.cwd(), "app/app/support/knowledge/[id]/page.tsx"),
  "utf8",
);
assert.doesNotMatch(articlePage, /getPublicKnowledgeArticle|marketingArticle/);
assert.match(articlePage, /renderAppPortalKnowledgePage/);

for (const locale of ["en", "no", "sv", "da", "pl", "uk", "es"]) {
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
console.log("published knowledge pass");
