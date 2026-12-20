import type { Translator } from "@/lib/i18n/translate";

export type KnowledgeTranslationLabels = {
  translateWithKompis: string;
  jobsTab: string;
  dialogTitle: string;
  dialogSubtitle: string;
  sourceLanguage: string;
  targetLanguages: string;
  selectAll: string;
  clearAll: string;
  scopeLabel: string;
  scopeAllArticles: string;
  scopeSelectedArticles: string;
  scopeCategories: string;
  scopeAllFaq: string;
  scopeSelectedFaq: string;
  modeLabel: string;
  modeMissingOnly: string;
  modeRefreshOutdated: string;
  modeRetryFailed: string;
  uniqueSources: string;
  unitsToTranslate: string;
  unitsSkipped: string;
  unitsOutdated: string;
  unitsConflict: string;
  costTitle: string;
  costUnavailable: string;
  confirmStart: string;
  cancel: string;
  startBlockedPricing: string;
  startBlockedEmpty: string;
  startBlockedJob: string;
  startDraftsSaved: string;
  startMockNote: string;
  jobsEmpty: string;
  jobsPersistenceNote: string;
  statusPending: string;
  statusQueued: string;
  statusRunning: string;
  statusPaused: string;
  statusCancelled: string;
  statusCompleted: string;
  statusFailed: string;
};

export function buildKnowledgeTranslationLabels(t: Translator): KnowledgeTranslationLabels {
  const p = "platform.knowledge.translation";
  return {
    translateWithKompis: t(`${p}.translateWithKompis`),
    jobsTab: t(`${p}.jobsTab`),
    dialogTitle: t(`${p}.dialogTitle`),
    dialogSubtitle: t(`${p}.dialogSubtitle`),
    sourceLanguage: t(`${p}.sourceLanguage`),
    targetLanguages: t(`${p}.targetLanguages`),
    selectAll: t(`${p}.selectAll`),
    clearAll: t(`${p}.clearAll`),
    scopeLabel: t(`${p}.scopeLabel`),
    scopeAllArticles: t(`${p}.scopeAllArticles`),
    scopeSelectedArticles: t(`${p}.scopeSelectedArticles`),
    scopeCategories: t(`${p}.scopeCategories`),
    scopeAllFaq: t(`${p}.scopeAllFaq`),
    scopeSelectedFaq: t(`${p}.scopeSelectedFaq`),
    modeLabel: t(`${p}.modeLabel`),
    modeMissingOnly: t(`${p}.modeMissingOnly`),
    modeRefreshOutdated: t(`${p}.modeRefreshOutdated`),
    modeRetryFailed: t(`${p}.modeRetryFailed`),
    uniqueSources: t(`${p}.uniqueSources`),
    unitsToTranslate: t(`${p}.unitsToTranslate`),
    unitsSkipped: t(`${p}.unitsSkipped`),
    unitsOutdated: t(`${p}.unitsOutdated`),
    unitsConflict: t(`${p}.unitsConflict`),
    costTitle: t(`${p}.costTitle`),
    costUnavailable: t(`${p}.costUnavailable`),
    confirmStart: t(`${p}.confirmStart`),
    cancel: t(`${p}.cancel`),
    startBlockedPricing: t(`${p}.startBlockedPricing`),
    startBlockedEmpty: t(`${p}.startBlockedEmpty`),
    startBlockedJob: t(`${p}.startBlockedJob`),
    startDraftsSaved: t(`${p}.startDraftsSaved`),
    startMockNote: t(`${p}.startMockNote`),
    jobsEmpty: t(`${p}.jobsEmpty`),
    jobsPersistenceNote: t(`${p}.jobsPersistenceNote`),
    statusPending: t(`${p}.statusPending`),
    statusQueued: t(`${p}.statusQueued`),
    statusRunning: t(`${p}.statusRunning`),
    statusPaused: t(`${p}.statusPaused`),
    statusCancelled: t(`${p}.statusCancelled`),
    statusCompleted: t(`${p}.statusCompleted`),
    statusFailed: t(`${p}.statusFailed`),
  };
}
