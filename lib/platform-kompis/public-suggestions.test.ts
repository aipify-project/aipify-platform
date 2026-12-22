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
  suggestionPublicSellerBecome: "become seller?",
  suggestionPublicSellerFree: "free seller?",
  suggestionPublicSellerProducts: "seller products?",
  suggestionPublicSellerCommission: "seller commission?",
  suggestionPublicSellerTools: "seller tools?",
  suggestionPublicInstall: "install?",
  suggestionPublicContact: "contact?",
  quickActionGetStarted: "Get started",
  quickActionFindInfo: "Find information",
  quickActionContactSupport: "Contact support",
  quickActionPublicHowItWorks: "See how it works",
  quickActionPublicFindPackage: "Find a package",
  quickActionPublicContactUs: "Contact us",
  quickActionPublicSellerHow: "How to become a seller",
  quickActionPublicSellerProducts: "Products you can sell",
  quickActionPublicSellerApply: "Apply to become a seller",
  suggestionAppWhatCanIDo: "What can I do here?",
  suggestionAppProducts: "Which products can I use?",
  suggestionAppGetStarted: "How do I get started?",
  suggestionAppInvoices: "Where do I find my invoices?",
  suggestionAppSupport: "How do I contact customer service?",
  suggestionAppBilling: "How do I manage subscription and payment details?",
  suggestionAppTeam: "How do I invite teammates and manage roles?",
  suggestionAppSalesPartner: "Where do I see sellers, commissions, and results?",
  suggestionAppSalesPartnerStart: "How do I get started with Sales Partner?",
  suggestionAppSalesPartnerRecruit: "How do I recruit sellers?",
  suggestionAppSalesPartnerCommissions: "How do I manage commissions?",
  suggestionAppSalesPartnerResults: "Where do I find my sales results?",
  suggestionAppSalesPartnerCampaignTop: "Which campaign has given me the most sales?",
  suggestionAppSalesPartnerCampaignProducts: "Which products can I earn commission on?",
  suggestionAppSalesPartnerCampaignLinkedIn: "Can you help me with a LinkedIn post?",
  suggestionAppSalesPartnerCampaignImprove: "How can I improve my campaign?",
  suggestionPlatformSellers: "How do I review seller status and qualification?",
  suggestionPlatformOperations: "Where do I see measured health and deployment evidence?",
  suggestionPlatformOrgManage: "How do I manage customer organizations?",
  suggestionPlatformOrgSubscriptions: "Where can I see customer subscriptions?",
  suggestionPlatformOrgLicenses: "How do I manage customer licenses?",
  suggestionPlatformOrgActivity: "How do I review customer activity?",
};

const publicQs = buildPlatformKompisSuggestedQuestions(
  { pageId: "home", pathname: "/", locale: "no" } as never,
  labels,
  "public",
);
assert.equal(publicQs.length, 3);
assert.ok(publicQs.every((q) => !/installations|roles|drafts|customers/i.test(q.prompt)));
assert.ok(publicQs.some((q) => q.id === "find"));
assert.ok(publicQs.some((q) => q.id === "start"));
assert.ok(publicQs.some((q) => q.id === "contact"));
assert.ok(publicQs.every((q) => Boolean(q.title && q.iconId)));

const spQs = buildPlatformKompisSuggestedQuestions(
  { pageId: "sales", pathname: "/sales-partner", locale: "no" } as never,
  labels,
  "public",
);
assert.equal(spQs[0]?.id, "sales-partner");
assert.equal(spQs[0]?.title, "See how it works");
assert.equal(spQs[1]?.id, "sales-package");
assert.equal(spQs[2]?.id, "sales-contact");

const sellerQs = buildPlatformKompisSuggestedQuestions(
  { pageId: "growth-partners", pathname: "/growth-partners", locale: "no" } as never,
  labels,
  "public",
);
assert.equal(sellerQs.length, 3);
assert.equal(sellerQs[0]?.id, "seller-become");
assert.equal(sellerQs[2]?.id, "seller-apply");
assert.ok(sellerQs.every((q) => q.id.startsWith("seller-")));
assert.ok(sellerQs.every((q) => Boolean(q.title && q.iconId)));

const platformQs = buildPlatformKompisSuggestedQuestions(
  { pageId: "dashboard", pathname: "/platform", locale: "en" } as never,
  labels,
  "platform",
);
assert.ok(platformQs.some((q) => q.id === "page"));
assert.ok(platformQs.length >= 3);

const orgQs = buildPlatformKompisSuggestedQuestions(
  {
    pageId: "organizations",
    pathname: "/platform/organizations",
    moduleId: "organizations",
    surface: "platform",
    titleKey: null,
  },
  labels,
  "platform",
);
assert.equal(orgQs.length, 4);
assert.deepEqual(
  orgQs.map((q) => q.id),
  ["org-manage", "org-subscriptions", "org-licenses", "org-activity"],
);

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
assert.equal(appOverviewQs.length, 4);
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

const appSalesQs = buildPlatformKompisSuggestedQuestions(
  {
    pageId: "sales_partner",
    pathname: "/app/sales-partner",
    moduleId: "sales_partner",
    surface: "sales_partner",
    titleKey: null,
  },
  labels,
  "app",
);
assert.equal(appSalesQs.length, 4);
assert.deepEqual(
  appSalesQs.map((q) => q.id),
  ["sales-start", "sales-recruit", "sales-commissions", "sales-results"],
);

const campaignQs = buildPlatformKompisSuggestedQuestions(
  {
    pageId: "sales_partner",
    pathname: "/app/sales-partner/links",
    moduleId: "sales_partner",
    surface: "sales_partner",
    titleKey: null,
  },
  labels,
  "app",
);
assert.deepEqual(
  campaignQs.map((q) => q.id),
  ["campaign-top", "campaign-products", "campaign-linkedin", "campaign-improve"],
);
assert.equal(campaignQs[0]?.prompt, "Which campaign has given me the most sales?");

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
assert.equal(sellersQs.length, 4);

console.log("platform-kompis public suggestions: PASS");
