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
  suggestionThisPage: string;
  suggestionInstallations: string;
  suggestionRoleAccess: string;
  suggestionKnowledgeDrafts: string;
  suggestionCustomers: string;
  suggestionPublicPricing: string;
  suggestionPublicStart: string;
  suggestionPublicSalesPartner: string;
  suggestionPublicInstall: string;
  suggestionPublicContact: string;
  openDeepLink: string;
  suggestedActions: string;
  openAction: string;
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
    suggestionThisPage: t(`${p}.suggestionThisPage`),
    suggestionInstallations: t(`${p}.suggestionInstallations`),
    suggestionRoleAccess: t(`${p}.suggestionRoleAccess`),
    suggestionKnowledgeDrafts: t(`${p}.suggestionKnowledgeDrafts`),
    suggestionCustomers: t(`${p}.suggestionCustomers`),
    suggestionPublicPricing: t(`${p}.suggestionPublicPricing`),
    suggestionPublicStart: t(`${p}.suggestionPublicStart`),
    suggestionPublicSalesPartner: t(`${p}.suggestionPublicSalesPartner`),
    suggestionPublicInstall: t(`${p}.suggestionPublicInstall`),
    suggestionPublicContact: t(`${p}.suggestionPublicContact`),
    openDeepLink: t(`${p}.openDeepLink`),
    suggestedActions: t(`${p}.suggestedActions`),
    openAction: t(`${p}.openAction`),
  };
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
