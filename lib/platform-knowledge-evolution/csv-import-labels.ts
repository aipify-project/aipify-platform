import type { Translator } from "@/lib/i18n/translate";

export type KnowledgeCsvImportLabels = {
  downloadTemplate: string;
  exportCsv: string;
  exportEmpty: string;
  importCsv: string;
  dialogTitleFaq: string;
  dialogTitleArticle: string;
  dialogSubtitle: string;
  selectFiles: string;
  preview: string;
  importDrafts: string;
  close: string;
  draftOnlyNote: string;
  bulkPublishBlocked: string;
  ownershipNote: string;
  ready: string;
  invalid: string;
  duplicates: string;
  conflicts: string;
  examplesSkipped: string;
  files: string;
  totalRows: string;
  remaining: string;
  overCapacity: string;
  wrongContentType: string;
  validating: string;
  importing: string;
  progress: string;
  resumeHint: string;
  batchFailedStop: string;
  downloadFailedRows: string;
  importResult: string;
  saved: string;
  failed: string;
  skipped: string;
  previewFailed: string;
  importFailed: string;
  noFiles: string;
  confirmHint: string;
  row: string;
  status: string;
  titleColumn: string;
  issues: string;
  statusReady: string;
  statusInvalid: string;
  statusDuplicate: string;
  statusConflict: string;
  statusExample: string;
  colLocale: string;
  colCategory: string;
  colSubcategory: string;
  colAudience: string;
};

export function buildKnowledgeCsvImportLabels(t: Translator): KnowledgeCsvImportLabels {
  const p = "platform.knowledge.csvImport";
  return {
    downloadTemplate: t(`${p}.downloadTemplate`),
    exportCsv: t(`${p}.exportCsv`),
    exportEmpty: t(`${p}.exportEmpty`),
    importCsv: t(`${p}.importCsv`),
    dialogTitleFaq: t(`${p}.dialogTitleFaq`),
    dialogTitleArticle: t(`${p}.dialogTitleArticle`),
    dialogSubtitle: t(`${p}.dialogSubtitle`),
    selectFiles: t(`${p}.selectFiles`),
    preview: t(`${p}.preview`),
    importDrafts: t(`${p}.importDrafts`),
    close: t(`${p}.close`),
    draftOnlyNote: t(`${p}.draftOnlyNote`),
    bulkPublishBlocked: t(`${p}.bulkPublishBlocked`),
    ownershipNote: t(`${p}.ownershipNote`),
    ready: t(`${p}.ready`),
    invalid: t(`${p}.invalid`),
    duplicates: t(`${p}.duplicates`),
    conflicts: t(`${p}.conflicts`),
    examplesSkipped: t(`${p}.examplesSkipped`),
    files: t(`${p}.files`),
    totalRows: t(`${p}.totalRows`),
    remaining: t(`${p}.remaining`),
    overCapacity: t(`${p}.overCapacity`),
    wrongContentType: t(`${p}.wrongContentType`),
    validating: t(`${p}.validating`),
    importing: t(`${p}.importing`),
    progress: t(`${p}.progress`),
    resumeHint: t(`${p}.resumeHint`),
    batchFailedStop: t(`${p}.batchFailedStop`),
    downloadFailedRows: t(`${p}.downloadFailedRows`),
    importResult: t(`${p}.importResult`),
    saved: t(`${p}.saved`),
    failed: t(`${p}.failed`),
    skipped: t(`${p}.skipped`),
    previewFailed: t(`${p}.previewFailed`),
    importFailed: t(`${p}.importFailed`),
    noFiles: t(`${p}.noFiles`),
    confirmHint: t(`${p}.confirmHint`),
    row: t(`${p}.row`),
    status: t(`${p}.status`),
    titleColumn: t(`${p}.titleColumn`),
    issues: t(`${p}.issues`),
    statusReady: t(`${p}.statusReady`),
    statusInvalid: t(`${p}.statusInvalid`),
    statusDuplicate: t(`${p}.statusDuplicate`),
    statusConflict: t(`${p}.statusConflict`),
    statusExample: t(`${p}.statusExample`),
    colLocale: t(`${p}.colLocale`),
    colCategory: t(`${p}.colCategory`),
    colSubcategory: t(`${p}.colSubcategory`),
    colAudience: t(`${p}.colAudience`),
  };
}

export function localizeCsvRowStatus(
  status: string,
  labels: KnowledgeCsvImportLabels,
): string {
  switch (status) {
    case "ready":
      return labels.statusReady;
    case "invalid":
      return labels.statusInvalid;
    case "duplicate":
      return labels.statusDuplicate;
    case "conflict_published":
      return labels.statusConflict;
    case "example_skipped":
      return labels.statusExample;
    default:
      return status;
  }
}
