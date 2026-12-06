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
    governance: string;
    translations: string;
    markets_seo: string;
    history: string;
  };
  governance: {
    title: string;
    subtitle: string;
    surfacesTitle: string;
    leaksTitle: string;
    noLeaks: string;
    missingKeys: string;
    englishLeaks: string;
    presentationContract: string;
    surfaces: Record<string, string>;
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
    surfacesWithDeviation: string;
    englishLeaks: string;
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
      governance: t(`${p}.tabs.governance`),
      translations: t(`${p}.tabs.translations`),
      markets_seo: t(`${p}.tabs.markets_seo`),
      history: t(`${p}.tabs.history`),
    },
    governance: {
      title: t(`${p}.governance.title`),
      subtitle: t(`${p}.governance.subtitle`),
      surfacesTitle: t(`${p}.governance.surfacesTitle`),
      leaksTitle: t(`${p}.governance.leaksTitle`),
      noLeaks: t(`${p}.governance.noLeaks`),
      missingKeys: t(`${p}.governance.missingKeys`),
      englishLeaks: t(`${p}.governance.englishLeaks`),
      presentationContract: t(`${p}.governance.presentationContract`),
      surfaces: {
        public_marketing: t(`${p}.governance.surfaces.public_marketing`),
        public_pricing: t(`${p}.governance.surfaces.public_pricing`),
        sales_partner: t(`${p}.governance.surfaces.sales_partner`),
        kompis_web: t(`${p}.governance.surfaces.kompis_web`),
        customer_app: t(`${p}.governance.surfaces.customer_app`),
        platform_admin: t(`${p}.governance.surfaces.platform_admin`),
      },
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
      complete: t(`${p}.status.complete`),
      deviation: t(`${p}.status.deviation`),
      missing: t(`${p}.status.missing`),
      partial: t(`${p}.status.partial`),
    },
    metrics: {
      activeLanguages: t(`${p}.metrics.activeLanguages`),
      draftLanguages: t(`${p}.metrics.draftLanguages`),
      publishedMarkets: t(`${p}.metrics.publishedMarkets`),
      missingKeys: t(`${p}.metrics.missingKeys`),
      surfacesWithDeviation: t(`${p}.metrics.surfacesWithDeviation`),
      englishLeaks: t(`${p}.metrics.englishLeaks`),
    },
  };
}
