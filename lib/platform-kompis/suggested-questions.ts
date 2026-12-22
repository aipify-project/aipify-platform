import type { AipifyIconId } from "@/lib/design/icons";
import type { PlatformKompisPageContext } from "./page-context";
import type { PlatformKompisWorkspace } from "./scope";

export type PlatformKompisSuggestedQuestion = {
  id: string;
  prompt: string;
  /** Short card title when empty-state uses stacked action cards. */
  title?: string;
  iconId?: AipifyIconId;
};

type SuggestionLabels = {
  suggestionThisPage: string;
  suggestionInstallations: string;
  suggestionRoleAccess: string;
  suggestionKnowledgeDrafts: string;
  suggestionCustomers: string;
  suggestionPublicPricing: string;
  suggestionPublicStart: string;
  suggestionPublicSalesPartner: string;
  suggestionPublicSellerBecome: string;
  suggestionPublicSellerFree: string;
  suggestionPublicSellerProducts: string;
  suggestionPublicSellerCommission: string;
  suggestionPublicSellerTools: string;
  suggestionPublicInstall: string;
  suggestionPublicContact: string;
  quickActionGetStarted: string;
  quickActionFindInfo: string;
  quickActionContactSupport: string;
  quickActionPublicHowItWorks: string;
  quickActionPublicFindPackage: string;
  quickActionPublicContactUs: string;
  quickActionPublicSellerHow: string;
  quickActionPublicSellerProducts: string;
  quickActionPublicSellerApply: string;
  suggestionAppWhatCanIDo: string;
  suggestionAppProducts: string;
  suggestionAppGetStarted: string;
  suggestionAppInvoices: string;
  suggestionAppSupport: string;
  suggestionAppBilling: string;
  suggestionAppTeam: string;
  suggestionAppSalesPartner: string;
  suggestionAppSalesPartnerStart: string;
  suggestionAppSalesPartnerRecruit: string;
  suggestionAppSalesPartnerCommissions: string;
  suggestionAppSalesPartnerResults: string;
  suggestionAppSalesPartnerCampaignTop: string;
  suggestionAppSalesPartnerCampaignProducts: string;
  suggestionAppSalesPartnerCampaignLinkedIn: string;
  suggestionAppSalesPartnerCampaignImprove: string;
  suggestionPlatformSellers: string;
  suggestionPlatformOperations: string;
  suggestionPlatformOrgManage: string;
  suggestionPlatformOrgSubscriptions: string;
  suggestionPlatformOrgLicenses: string;
  suggestionPlatformOrgActivity: string;
};

/**
 * Page-aware suggested questions for Platform Premium Kompis, APP Kompis, and public website.
 * Never references customer Website Kompis / Bedrift public chains.
 */
export function buildPlatformKompisSuggestedQuestions(
  pageContext: PlatformKompisPageContext,
  labels: SuggestionLabels,
  workspace: PlatformKompisWorkspace = "platform",
): PlatformKompisSuggestedQuestion[] {
  if (workspace === "public") {
    const path = pageContext.pathname.toLowerCase();
    const publicCards: PlatformKompisSuggestedQuestion[] = [
      {
        id: "start",
        title: labels.quickActionGetStarted,
        prompt: labels.suggestionPublicStart,
        iconId: "nav.dashboard",
      },
      {
        id: "find",
        title: labels.quickActionFindInfo,
        prompt: labels.suggestionPublicPricing,
        iconId: "nav.knowledge",
      },
      {
        id: "contact",
        title: labels.quickActionContactSupport,
        prompt: labels.suggestionPublicContact,
        iconId: "comm.support",
      },
    ];
    if (path.includes("growth-partner") || path.includes("/sell")) {
      return [
        {
          id: "seller-become",
          title: labels.quickActionPublicSellerHow,
          prompt: labels.suggestionPublicSellerBecome,
          iconId: "nav.sellers",
        },
        {
          id: "seller-products",
          title: labels.quickActionPublicSellerProducts,
          prompt: labels.suggestionPublicSellerProducts,
          iconId: "nav.knowledge",
        },
        {
          id: "seller-apply",
          title: labels.quickActionPublicSellerApply,
          prompt: labels.suggestionPublicSellerFree,
          iconId: "nav.sellers",
        },
      ];
    }
    if (path.includes("sales-partner")) {
      return [
        {
          id: "sales-partner",
          title: labels.quickActionPublicHowItWorks,
          prompt: labels.suggestionPublicSalesPartner,
          iconId: "nav.sellers",
        },
        {
          id: "sales-package",
          title: labels.quickActionPublicFindPackage,
          prompt: labels.suggestionPublicPricing,
          iconId: "nav.knowledge",
        },
        {
          id: "sales-contact",
          title: labels.quickActionPublicContactUs,
          prompt: labels.suggestionPublicContact,
          iconId: "comm.support",
        },
      ];
    }
    return publicCards;
  }

  const campaignPath = pageContext.pathname.toLowerCase();
  if (
    workspace !== "public" &&
    (campaignPath.includes("/sales-partner/links") ||
      campaignPath.includes("/growth-partner/links") ||
      campaignPath.includes("/partners/referrals/links"))
  ) {
    return [
      { id: "campaign-top", prompt: labels.suggestionAppSalesPartnerCampaignTop },
      { id: "campaign-products", prompt: labels.suggestionAppSalesPartnerCampaignProducts },
      { id: "campaign-linkedin", prompt: labels.suggestionAppSalesPartnerCampaignLinkedIn },
      { id: "campaign-improve", prompt: labels.suggestionAppSalesPartnerCampaignImprove },
    ];
  }

  if (workspace === "app") {
    return buildAppSuggestedQuestions(pageContext, labels);
  }

  const pageId = pageContext.pageId.toLowerCase();
  const path = pageContext.pathname.toLowerCase();

  const base: PlatformKompisSuggestedQuestion[] = [
    { id: "page", prompt: labels.suggestionThisPage },
    { id: "install", prompt: labels.suggestionInstallations },
    { id: "roles", prompt: labels.suggestionRoleAccess },
    { id: "customers", prompt: labels.suggestionCustomers },
  ];

  if (
    pageId.includes("organization") ||
    pageId.includes("customer") ||
    path.includes("/platform/organizations") ||
    path.includes("/platform/customers")
  ) {
    return [
      { id: "org-manage", prompt: labels.suggestionPlatformOrgManage },
      { id: "org-subscriptions", prompt: labels.suggestionPlatformOrgSubscriptions },
      { id: "org-licenses", prompt: labels.suggestionPlatformOrgLicenses },
      { id: "org-activity", prompt: labels.suggestionPlatformOrgActivity },
    ];
  }

  if (
    pageId.includes("seller") ||
    path.includes("/platform/sellers") ||
    path.includes("sales-partner")
  ) {
    return [
      { id: "sellers", prompt: labels.suggestionPlatformSellers },
      { id: "customers", prompt: labels.suggestionCustomers },
      ...base,
    ].slice(0, 4);
  }

  if (
    pageId.includes("operation") ||
    pageId.includes("health") ||
    path.includes("/platform/operations") ||
    path.includes("/platform/health")
  ) {
    return [
      { id: "operations", prompt: labels.suggestionPlatformOperations },
      ...base,
    ].slice(0, 4);
  }

  if (
    pageId.includes("knowledge") ||
    path.includes("/platform/knowledge") ||
    path.includes("kompis")
  ) {
    return [
      { id: "knowledge", prompt: labels.suggestionKnowledgeDrafts },
      ...base,
    ].slice(0, 4);
  }

  return base.slice(0, 4);
}

function buildAppSuggestedQuestions(
  pageContext: PlatformKompisPageContext,
  labels: SuggestionLabels,
): PlatformKompisSuggestedQuestion[] {
  const path = pageContext.pathname.toLowerCase();
  const pageId = pageContext.pageId.toLowerCase();

  const general: PlatformKompisSuggestedQuestion[] = [
    { id: "what", prompt: labels.suggestionAppWhatCanIDo },
    { id: "products", prompt: labels.suggestionAppProducts },
    { id: "start", prompt: labels.suggestionAppGetStarted },
    { id: "invoices", prompt: labels.suggestionAppInvoices },
    { id: "support", prompt: labels.suggestionAppSupport },
  ];

  if (path.includes("/billing") || path.includes("/settings/billing") || pageId.includes("billing")) {
    return [
      { id: "billing", prompt: labels.suggestionAppBilling },
      { id: "invoices", prompt: labels.suggestionAppInvoices },
      { id: "support", prompt: labels.suggestionAppSupport },
      { id: "products", prompt: labels.suggestionAppProducts },
    ];
  }

  if (path.includes("/team") || pageId.includes("team")) {
    return [
      { id: "team", prompt: labels.suggestionAppTeam },
      { id: "what", prompt: labels.suggestionAppWhatCanIDo },
      { id: "support", prompt: labels.suggestionAppSupport },
      { id: "start", prompt: labels.suggestionAppGetStarted },
    ];
  }

  if (
    path.includes("/kompis-bedrift") ||
    pageId.includes("kompisbedrift") ||
    pageId.includes("bedrift")
  ) {
    return [
      { id: "team", prompt: labels.suggestionAppTeam },
      { id: "products", prompt: labels.suggestionAppProducts },
      { id: "what", prompt: labels.suggestionAppWhatCanIDo },
      { id: "support", prompt: labels.suggestionAppSupport },
    ];
  }

  if (path.includes("/sales-partner") || path.includes("/growth-partner") || pageId.includes("sales")) {
    return [
      { id: "sales-start", prompt: labels.suggestionAppSalesPartnerStart },
      { id: "sales-recruit", prompt: labels.suggestionAppSalesPartnerRecruit },
      { id: "sales-commissions", prompt: labels.suggestionAppSalesPartnerCommissions },
      { id: "sales-results", prompt: labels.suggestionAppSalesPartnerResults },
    ];
  }

  return general.slice(0, 4);
}
