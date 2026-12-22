import type { Translator } from "@/lib/i18n/translate";
import { kompisFamilyName } from "@/lib/brand/kompis-buddy-display";
import {
  PLATFORM_KOMPIS_AUDIENCES,
  type PlatformKompisAudience,
} from "./audiences";
import type { PlatformKompisWorkspace } from "./scope";

export type PlatformKompisAssistantLabels = {
  open: string;
  close: string;
  expand: string;
  collapse: string;
  title: string;
  subtitle: string;
  placeholder: string;
  send: string;
  newConversation: string;
  startNewChat: string;
  scrollToLatest: string;
  scrollToLatestAria: string;
  pageContext: string;
  loading: string;
  errorTitle: string;
  retry: string;
  emptyHint: string;
  sources: string;
  unknown: string;
  cancelled: string;
  relatedVideos: string;
  openVideo: string;
  durationUnavailable: string;
  videosEmpty: string;
  videosUnavailable: string;
  duration: string;
  /** Localized page titles for known nav ids (never raw camelCase in UI). */
  pageTitleKnowledgeCenter: string;
  pageTitlePublic: string;
  assistantSender: string;
  youSender: string;
  copyAnswer: string;
  copyConfirm: string;
  thumbsUp: string;
  thumbsDown: string;
  feedbackThanks: string;
  feedbackUnavailable: string;
  feedbackReasonIncorrect: string;
  feedbackReasonIncomplete: string;
  feedbackReasonOutdated: string;
  feedbackReasonHardToUnderstand: string;
  feedbackReasonWrongLanguage: string;
  feedbackReasonOther: string;
  feedbackSubmit: string;
  feedbackCancel: string;
  welcomeSuggestionsHint: string;
  welcomeTitleApp: string;
  welcomeBodyApp: string;
  welcomeTitlePlatform: string;
  welcomeBodyPlatform: string;
  welcomeTitlePublic: string;
  welcomeBodyPublic: string;
  welcomeBodyPublicKompisWeb: string;
  welcomeBodyPublicSalesPartner: string;
  welcomeBodyPublicSeller: string;
  welcomeSuggestionsHintApp: string;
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
  insufficientEvidence: string;
  technicalFailure: string;
  openSupport: string;
  copyQuestion: string;
  questionCopied: string;
  mascotAlt: string;
  feedbackUnavailableApp: string;
  openDeepLink: string;
  suggestedActions: string;
  openAction: string;
  productStateActive: string;
  productStateLifetime: string;
  productStateAvailable: string;
  productStateComingSoon: string;
  productStateUnknown: string;
  poweredByAipify: string;
  quickActionGetStarted: string;
  quickActionFindInfo: string;
  quickActionContactSupport: string;
  quickActionPublicHowItWorks: string;
  quickActionPublicFindPackage: string;
  quickActionPublicContactUs: string;
  quickActionPublicSellerHow: string;
  quickActionPublicSellerProducts: string;
  quickActionPublicSellerApply: string;
  dockMoveRight: string;
  dockMoveCenter: string;
  calendarTitle: string;
  calendarEmpty: string;
  calendarUnavailable: string;
  calendarForbidden: string;
  calendarOpenMeetings: string;
  galleryTitle: string;
  galleryEmpty: string;
  galleryUnavailable: string;
  tableTitle: string;
  tableUnavailable: string;
  tableProduct: string;
  tableStatus: string;
  tablePrice: string;
  calendarAgenda: string;
  calendarDay: string;
  calendarMonth: string;
  calendarWeek: string;
  calendarPrev: string;
  calendarNext: string;
  galleryPrev: string;
  galleryNext: string;
  companyKnowledgeSource: string;
  examLockActive: string;
};

export type PlatformKompisHubLabels = {
  title: string;
  subtitle: string;
  tabs: {
    overview: string;
    knowledge: string;
    communication: string;
    insight: string;
    models: string;
    settings: string;
  };
};

export type PlatformKompisAudienceLabels = Record<PlatformKompisAudience, string>;

function withName(template: string, name: string): string {
  return template.replaceAll("{name}", name);
}

function titleKeyForWorkspace(workspace: PlatformKompisWorkspace): string {
  switch (workspace) {
    case "platform":
      return "titlePlatform";
    case "support":
      return "titleSupport";
    case "growth_partner":
      return "titleGrowthPartner";
    case "merchant_sales_partner":
      return "titleSalesPartner";
    case "public":
      return "titlePublic";
    case "app":
      return "titleApp";
    default:
      return "titleApp";
  }
}

export function buildPlatformKompisAssistantLabels(
  t: Translator,
  locale: string,
  workspace: PlatformKompisWorkspace = "platform",
): PlatformKompisAssistantLabels {
  const name = kompisFamilyName(locale);
  const p = "platform.platformKompis.assistant";
  return {
    open: withName(t(`${p}.open`), name),
    close: t(`${p}.close`),
    expand: t(`${p}.expand`),
    collapse: t(`${p}.collapse`),
    title: withName(t(`${p}.${titleKeyForWorkspace(workspace)}`), name),
    subtitle: t(`${p}.subtitle`),
    placeholder: t(`${p}.placeholder`),
    send: t(`${p}.send`),
    newConversation: t(`${p}.newConversation`),
    startNewChat: t(`${p}.startNewChat`),
    scrollToLatest: t(`${p}.scrollToLatest`),
    scrollToLatestAria: t(`${p}.scrollToLatestAria`),
    pageContext: t(`${p}.pageContext`),
    loading: t(`${p}.loading`),
    errorTitle: t(`${p}.errorTitle`),
    retry: t(`${p}.retry`),
    emptyHint: withName(t(`${p}.emptyHint`), name),
    sources: t(`${p}.sources`),
    unknown: t(`${p}.unknown`),
    cancelled: t(`${p}.cancelled`),
    relatedVideos: t(`${p}.relatedVideos`),
    openVideo: t(`${p}.openVideo`),
    durationUnavailable: t(`${p}.durationUnavailable`),
    videosEmpty: t(`${p}.videosEmpty`),
    videosUnavailable: t(`${p}.videosUnavailable`),
    duration: t(`${p}.duration`),
    pageTitleKnowledgeCenter: t("platform.nav.knowledgeCenter"),
    pageTitlePublic: t(`${p}.pageTitlePublic`),
    assistantSender: withName(t(`${p}.assistantSender`), name),
    youSender: t(`${p}.youSender`),
    copyAnswer: t(`${p}.copyAnswer`),
    copyConfirm: t(`${p}.copyConfirm`),
    thumbsUp: t(`${p}.thumbsUp`),
    thumbsDown: t(`${p}.thumbsDown`),
    feedbackThanks: t(`${p}.feedbackThanks`),
    feedbackUnavailable: t(`${p}.feedbackUnavailable`),
    feedbackReasonIncorrect: t(`${p}.feedbackReasonIncorrect`),
    feedbackReasonIncomplete: t(`${p}.feedbackReasonIncomplete`),
    feedbackReasonOutdated: t(`${p}.feedbackReasonOutdated`),
    feedbackReasonHardToUnderstand: t(`${p}.feedbackReasonHardToUnderstand`),
    feedbackReasonWrongLanguage: t(`${p}.feedbackReasonWrongLanguage`),
    feedbackReasonOther: t(`${p}.feedbackReasonOther`),
    feedbackSubmit: t(`${p}.feedbackSubmit`),
    feedbackCancel: t(`${p}.feedbackCancel`),
    welcomeSuggestionsHint: t(`${p}.welcomeSuggestionsHint`),
    welcomeTitleApp: withName(t(`${p}.welcomeTitleApp`), name),
    welcomeBodyApp: t(`${p}.welcomeBodyApp`),
    welcomeTitlePlatform: withName(t(`${p}.welcomeTitlePlatform`), name),
    welcomeBodyPlatform: t(`${p}.welcomeBodyPlatform`),
    welcomeTitlePublic: withName(t(`${p}.welcomeTitlePublic`), name),
    welcomeBodyPublic: t(`${p}.welcomeBodyPublic`),
    welcomeBodyPublicKompisWeb: t(`${p}.welcomeBodyPublicKompisWeb`),
    welcomeBodyPublicSalesPartner: t(`${p}.welcomeBodyPublicSalesPartner`),
    welcomeBodyPublicSeller: t(`${p}.welcomeBodyPublicSeller`),
    welcomeSuggestionsHintApp: t(`${p}.welcomeSuggestionsHintApp`),
    suggestionThisPage: t(`${p}.suggestionThisPage`),
    suggestionInstallations: t(`${p}.suggestionInstallations`),
    suggestionRoleAccess: t(`${p}.suggestionRoleAccess`),
    suggestionKnowledgeDrafts: t(`${p}.suggestionKnowledgeDrafts`),
    suggestionCustomers: t(`${p}.suggestionCustomers`),
    suggestionPublicPricing: t(`${p}.suggestionPublicPricing`),
    suggestionPublicStart: t(`${p}.suggestionPublicStart`),
    suggestionPublicSalesPartner: t(`${p}.suggestionPublicSalesPartner`),
    suggestionPublicSellerBecome: t(`${p}.suggestionPublicSellerBecome`),
    suggestionPublicSellerFree: t(`${p}.suggestionPublicSellerFree`),
    suggestionPublicSellerProducts: t(`${p}.suggestionPublicSellerProducts`),
    suggestionPublicSellerCommission: t(`${p}.suggestionPublicSellerCommission`),
    suggestionPublicSellerTools: t(`${p}.suggestionPublicSellerTools`),
    suggestionPublicInstall: t(`${p}.suggestionPublicInstall`),
    suggestionPublicContact: t(`${p}.suggestionPublicContact`),
    suggestionAppWhatCanIDo: t(`${p}.suggestionAppWhatCanIDo`),
    suggestionAppProducts: t(`${p}.suggestionAppProducts`),
    suggestionAppGetStarted: t(`${p}.suggestionAppGetStarted`),
    suggestionAppInvoices: t(`${p}.suggestionAppInvoices`),
    suggestionAppSupport: t(`${p}.suggestionAppSupport`),
    suggestionAppBilling: t(`${p}.suggestionAppBilling`),
    suggestionAppTeam: t(`${p}.suggestionAppTeam`),
    suggestionAppSalesPartner: t(`${p}.suggestionAppSalesPartner`),
    suggestionAppSalesPartnerStart: t(`${p}.suggestionAppSalesPartnerStart`),
    suggestionAppSalesPartnerRecruit: t(`${p}.suggestionAppSalesPartnerRecruit`),
    suggestionAppSalesPartnerCommissions: t(`${p}.suggestionAppSalesPartnerCommissions`),
    suggestionAppSalesPartnerResults: t(`${p}.suggestionAppSalesPartnerResults`),
    suggestionAppSalesPartnerCampaignTop: t(`${p}.suggestionAppSalesPartnerCampaignTop`),
    suggestionAppSalesPartnerCampaignProducts: t(`${p}.suggestionAppSalesPartnerCampaignProducts`),
    suggestionAppSalesPartnerCampaignLinkedIn: t(`${p}.suggestionAppSalesPartnerCampaignLinkedIn`),
    suggestionAppSalesPartnerCampaignImprove: t(`${p}.suggestionAppSalesPartnerCampaignImprove`),
    suggestionPlatformSellers: t(`${p}.suggestionPlatformSellers`),
    suggestionPlatformOperations: t(`${p}.suggestionPlatformOperations`),
    suggestionPlatformOrgManage: t(`${p}.suggestionPlatformOrgManage`),
    suggestionPlatformOrgSubscriptions: t(`${p}.suggestionPlatformOrgSubscriptions`),
    suggestionPlatformOrgLicenses: t(`${p}.suggestionPlatformOrgLicenses`),
    suggestionPlatformOrgActivity: t(`${p}.suggestionPlatformOrgActivity`),
    insufficientEvidence: t(`${p}.insufficientEvidence`),
    technicalFailure: t(`${p}.technicalFailure`),
    openSupport: t(`${p}.openSupport`),
    copyQuestion: t(`${p}.copyQuestion`),
    questionCopied: t(`${p}.questionCopied`),
    mascotAlt: withName(t(`${p}.mascotAlt`), name),
    feedbackUnavailableApp: t(`${p}.feedbackUnavailableApp`),
    openDeepLink: t(`${p}.openDeepLink`),
    suggestedActions: t(`${p}.suggestedActions`),
    openAction: t(`${p}.openAction`),
    productStateActive: t(`${p}.productStateActive`),
    productStateLifetime: t(`${p}.productStateLifetime`),
    productStateAvailable: t(`${p}.productStateAvailable`),
    productStateComingSoon: t(`${p}.productStateComingSoon`),
    productStateUnknown: t(`${p}.productStateUnknown`),
    poweredByAipify: t(`${p}.poweredByAipify`),
    quickActionGetStarted: t(`${p}.quickActionGetStarted`),
    quickActionFindInfo: t(`${p}.quickActionFindInfo`),
    quickActionContactSupport: t(`${p}.quickActionContactSupport`),
    quickActionPublicHowItWorks: t(`${p}.quickActionPublicHowItWorks`),
    quickActionPublicFindPackage: t(`${p}.quickActionPublicFindPackage`),
    quickActionPublicContactUs: t(`${p}.quickActionPublicContactUs`),
    quickActionPublicSellerHow: t(`${p}.quickActionPublicSellerHow`),
    quickActionPublicSellerProducts: t(`${p}.quickActionPublicSellerProducts`),
    quickActionPublicSellerApply: t(`${p}.quickActionPublicSellerApply`),
    dockMoveRight: withName(t(`${p}.dockMoveRight`), name),
    dockMoveCenter: withName(t(`${p}.dockMoveCenter`), name),
    calendarTitle: t(`${p}.calendarTitle`),
    calendarEmpty: t(`${p}.calendarEmpty`),
    calendarUnavailable: t(`${p}.calendarUnavailable`),
    calendarForbidden: t(`${p}.calendarForbidden`),
    calendarOpenMeetings: t(`${p}.calendarOpenMeetings`),
    galleryTitle: t(`${p}.galleryTitle`),
    galleryEmpty: t(`${p}.galleryEmpty`),
    galleryUnavailable: t(`${p}.galleryUnavailable`),
    tableTitle: t(`${p}.tableTitle`),
    tableUnavailable: t(`${p}.tableUnavailable`),
    tableProduct: t(`${p}.tableProduct`),
    tableStatus: t(`${p}.tableStatus`),
    tablePrice: t(`${p}.tablePrice`),
    calendarAgenda: t(`${p}.calendarAgenda`),
    calendarDay: t(`${p}.calendarDay`),
    calendarMonth: t(`${p}.calendarMonth`),
    calendarWeek: t(`${p}.calendarWeek`),
    calendarPrev: t(`${p}.calendarPrev`),
    calendarNext: t(`${p}.calendarNext`),
    galleryPrev: t(`${p}.galleryPrev`),
    galleryNext: t(`${p}.galleryNext`),
    companyKnowledgeSource: t(`${p}.companyKnowledgeSource`),
    examLockActive: t(`${p}.examLockActive`),
  };
}

/**
 * Client-safe page title for Kompis context chips.
 * Must not live on serializable labels props (functions break Client Components).
 */
export function resolvePlatformKompisPageTitle(
  pageId: string,
  labels: Pick<PlatformKompisAssistantLabels, "pageTitleKnowledgeCenter" | "pageTitlePublic">,
  _titleKey?: string | null,
): string {
  if (pageId === "knowledgeCenter") return labels.pageTitleKnowledgeCenter;
  if (pageId === "public") return labels.pageTitlePublic;
  if (pageId === "aipifyAcademy" || pageId === "aipifyAcademyCourse") return "Aipify Academy";
  if (pageId === "academyStudio" || pageId === "platformAcademyStudio") return "Academy Studio";
  return pageId
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function buildPlatformKompisHubLabels(
  t: Translator,
  locale: string,
): PlatformKompisHubLabels {
  const name = kompisFamilyName(locale);
  const p = "platform.platformKompis.hub";
  return {
    title: withName(t(`${p}.title`), name),
    subtitle: t(`${p}.subtitle`),
    tabs: {
      overview: t(`${p}.tabs.overview`),
      knowledge: t(`${p}.tabs.knowledge`),
      communication: t(`${p}.tabs.communication`),
      insight: t(`${p}.tabs.insight`),
      models: t(`${p}.tabs.models`),
      settings: t(`${p}.tabs.settings`),
    },
  };
}

export function buildPlatformKompisAudienceLabels(t: Translator): PlatformKompisAudienceLabels {
  const p = "platform.platformKompis.audiences";
  return Object.fromEntries(
    PLATFORM_KOMPIS_AUDIENCES.map((key) => [key, t(`${p}.${key}`)]),
  ) as PlatformKompisAudienceLabels;
}
