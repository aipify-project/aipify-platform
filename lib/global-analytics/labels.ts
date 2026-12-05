import type { Translator } from "@/lib/i18n/translate";

export type GlobalAnalyticsLabels = {
  title: string;
  subtitle: string;
  reuseTitle: string;
  financeContract: string;
  identityContract: string;
  ga4Canonical: string;
  ga4Configured: string;
  ga4NotConfigured: string;
  kompisTitle: string;
  kompisBody: string;
  knowledgeLink: string;
  sessions: string;
  navigationActions: string;
  faqViews: string;
  knowledgeViews: string;
  verifiedZero: string;
  unavailable: string;
  sourcesTitle: string;
};

export function buildGlobalAnalyticsLabels(t: Translator): GlobalAnalyticsLabels {
  const p = "platform.analytics.global";
  return {
    title: t(`${p}.title`),
    subtitle: t(`${p}.subtitle`),
    reuseTitle: t(`${p}.reuseTitle`),
    financeContract: t(`${p}.financeContract`),
    identityContract: t(`${p}.identityContract`),
    ga4Canonical: t(`${p}.ga4Canonical`),
    ga4Configured: t(`${p}.ga4Configured`),
    ga4NotConfigured: t(`${p}.ga4NotConfigured`),
    kompisTitle: t(`${p}.kompisTitle`),
    kompisBody: t(`${p}.kompisBody`),
    knowledgeLink: t(`${p}.knowledgeLink`),
    sessions: t(`${p}.sessions`),
    navigationActions: t(`${p}.navigationActions`),
    faqViews: t(`${p}.faqViews`),
    knowledgeViews: t(`${p}.knowledgeViews`),
    verifiedZero: t(`${p}.verifiedZero`),
    unavailable: t(`${p}.unavailable`),
    sourcesTitle: t(`${p}.sourcesTitle`),
  };
}
