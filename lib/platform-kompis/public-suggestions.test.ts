import assert from "node:assert/strict";
import { buildPlatformKompisSuggestedQuestions } from "./suggested-questions";

const labels = {
  suggestionThisPage: "page",
  suggestionInstallations: "installations",
  suggestionRoleAccess: "roles",
  suggestionKnowledgeDrafts: "drafts",
  suggestionCustomers: "customers",
  suggestionPublicPricing: "pricing?",
  suggestionPublicStart: "start free?",
  suggestionPublicSalesPartner: "sales partner?",
  suggestionPublicInstall: "install?",
  suggestionPublicContact: "contact?",
  suggestionAppWhatCanIDo: "What can I do here?",
  suggestionAppProducts: "Which products can I use?",
  suggestionAppGetStarted: "How do I get started?",
  suggestionAppInvoices: "Where do I find my invoices?",
  suggestionAppSupport: "How do I contact customer service?",
  suggestionAppBilling: "How do I manage subscription and payment details?",
  suggestionAppTeam: "How do I invite teammates and manage roles?",
  suggestionAppSalesPartner: "Where do I see sellers, commissions, and results?",
  suggestionPlatformSellers: "How do I review seller status and qualification?",
  suggestionPlatformOperations: "Where do I see measured health and deployment evidence?",
};

const publicQs = buildPlatformKompisSuggestedQuestions(
  { pageId: "home", pathname: "/", locale: "no" } as never,
  labels,
  "public",
);
assert.equal(publicQs.length, 4);
assert.ok(publicQs.every((q) => !/installations|roles|drafts|customers/i.test(q.prompt)));
assert.ok(publicQs.some((q) => q.id === "pricing"));
assert.ok(publicQs.some((q) => q.id === "start"));

const spQs = buildPlatformKompisSuggestedQuestions(
  { pageId: "sales", pathname: "/sales-partner", locale: "no" } as never,
  labels,
  "public",
);
assert.equal(spQs[0]?.id, "sales-partner");

const platformQs = buildPlatformKompisSuggestedQuestions(
  { pageId: "dashboard", pathname: "/platform", locale: "en" } as never,
  labels,
  "platform",
);
assert.ok(platformQs.some((q) => q.id === "page"));

const appOverviewQs = buildPlatformKompisSuggestedQuestions(
  {
    pageId: "overview",
    pathname: "/app",
    moduleId: "overview",
    surface: "app",
    titleKey: "dashboard.nav.overview",
  },
  labels,
  "app",
);
assert.ok(appOverviewQs.length >= 4);
assert.ok(appOverviewQs.some((q) => q.id === "products"));
assert.ok(appOverviewQs.every((q) => !/installations|Platform role/i.test(q.prompt)));

const appBillingQs = buildPlatformKompisSuggestedQuestions(
  {
    pageId: "billing",
    pathname: "/app/settings/billing",
    moduleId: "billing",
    surface: "app",
    titleKey: "dashboard.nav.billing",
  },
  labels,
  "app",
);
assert.equal(appBillingQs[0]?.id, "billing");

const sellersQs = buildPlatformKompisSuggestedQuestions(
  {
    pageId: "sellers",
    pathname: "/platform/sellers",
    moduleId: "sellers",
    surface: "platform",
    titleKey: null,
  },
  labels,
  "platform",
);
assert.equal(sellersQs[0]?.id, "sellers");

console.log("platform-kompis public suggestions: PASS");
