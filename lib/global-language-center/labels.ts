import type { createTranslator } from "@/lib/i18n/translate";

type T = ReturnType<typeof createTranslator>;

export type LanguageCenterLabels = {
  title: string;
  subtitle: string;
  principle: string;
  lastChecked: string;
  loading: string;
  empty: string;
  error: string;
  retry: string;
  addLanguage: string;
  generatePack: string;
  publish: string;
  refreshCoverage: string;
  checkSeo: string;
  mockTranslate: string;
  paidBlocked: string;
  gscBlocked: string;
  migrationBlocked: string;
  persistenceNote: string;
  searchPlaceholder: string;
  createDraft: string;
  localeId: string;
  displayName: string;
  nativeName: string;
  bcp47: string;
  direction: string;
  saveDraft: string;
  cancel: string;
  supportPreview: string;
  originalMessage: string;
  runPreview: string;
  tabs: {
    languages: string;
    translations: string;
    markets_seo: string;
    history: string;
  };
  columns: {
    language: string;
    status: string;
    completeness: string;
    direction: string;
    companion: string;
    coverage: string;
    missing: string;
    market: string;
    urlPrefix: string;
    hreflang: string;
    sitemap: string;
    gsc: string;
    actor: string;
    time: string;
    action: string;
    detail: string;
    cost: string;
  };
  status: Record<string, string>;
  metrics: {
    activeLanguages: string;
    draftLanguages: string;
    publishedMarkets: string;
    missingKeys: string;
  };
};

export function buildLanguageCenterLabels(t: T): LanguageCenterLabels {
  const p = "platform.languageCenter";
  return {
    title: t(`${p}.title`),
    subtitle: t(`${p}.subtitle`),
    principle: t(`${p}.principle`),
    lastChecked: t(`${p}.lastChecked`),
    loading: t(`${p}.loading`),
    empty: t(`${p}.empty`),
    error: t(`${p}.error`),
    retry: t(`${p}.retry`),
    addLanguage: t(`${p}.addLanguage`),
    generatePack: t(`${p}.generatePack`),
    publish: t(`${p}.publish`),
    refreshCoverage: t(`${p}.refreshCoverage`),
    checkSeo: t(`${p}.checkSeo`),
    mockTranslate: t(`${p}.mockTranslate`),
    paidBlocked: t(`${p}.paidBlocked`),
    gscBlocked: t(`${p}.gscBlocked`),
    migrationBlocked: t(`${p}.migrationBlocked`),
    persistenceNote: t(`${p}.persistenceNote`),
    searchPlaceholder: t(`${p}.searchPlaceholder`),
    createDraft: t(`${p}.createDraft`),
    localeId: t(`${p}.localeId`),
    displayName: t(`${p}.displayName`),
    nativeName: t(`${p}.nativeName`),
    bcp47: t(`${p}.bcp47`),
    direction: t(`${p}.direction`),
    saveDraft: t(`${p}.saveDraft`),
    cancel: t(`${p}.cancel`),
    supportPreview: t(`${p}.supportPreview`),
    originalMessage: t(`${p}.originalMessage`),
    runPreview: t(`${p}.runPreview`),
    tabs: {
      languages: t(`${p}.tabs.languages`),
      translations: t(`${p}.tabs.translations`),
      markets_seo: t(`${p}.tabs.markets_seo`),
      history: t(`${p}.tabs.history`),
    },
    columns: {
      language: t(`${p}.columns.language`),
      status: t(`${p}.columns.status`),
      completeness: t(`${p}.columns.completeness`),
      direction: t(`${p}.columns.direction`),
      companion: t(`${p}.columns.companion`),
      coverage: t(`${p}.columns.coverage`),
      missing: t(`${p}.columns.missing`),
      market: t(`${p}.columns.market`),
      urlPrefix: t(`${p}.columns.urlPrefix`),
      hreflang: t(`${p}.columns.hreflang`),
      sitemap: t(`${p}.columns.sitemap`),
      gsc: t(`${p}.columns.gsc`),
      actor: t(`${p}.columns.actor`),
      time: t(`${p}.columns.time`),
      action: t(`${p}.columns.action`),
      detail: t(`${p}.columns.detail`),
      cost: t(`${p}.columns.cost`),
    },
    status: {
      active: t(`${p}.status.active`),
      in_review: t(`${p}.status.in_review`),
      translation_required: t(`${p}.status.translation_required`),
      draft: t(`${p}.status.draft`),
      disabled: t(`${p}.status.disabled`),
      published: t(`${p}.status.published`),
      translation_in_progress: t(`${p}.status.translation_in_progress`),
      ready_for_review: t(`${p}.status.ready_for_review`),
      archived: t(`${p}.status.archived`),
    },
    metrics: {
      activeLanguages: t(`${p}.metrics.activeLanguages`),
      draftLanguages: t(`${p}.metrics.draftLanguages`),
      publishedMarkets: t(`${p}.metrics.publishedMarkets`),
      missingKeys: t(`${p}.metrics.missingKeys`),
    },
  };
}
