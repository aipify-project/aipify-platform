import type { Translator } from "@/lib/i18n/translate";

export type KnowledgeCsvImportLabels = {
  downloadTemplate: string;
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
  importResult: string;
  saved: string;
  failed: string;
  previewFailed: string;
  importFailed: string;
  noFiles: string;
  confirmHint: string;
  row: string;
  status: string;
  titleColumn: string;
  issues: string;
};

export function buildKnowledgeCsvImportLabels(t: Translator): KnowledgeCsvImportLabels {
  const p = "platform.knowledge.csvImport";
  return {
    downloadTemplate: t(`${p}.downloadTemplate`),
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
    importResult: t(`${p}.importResult`),
    saved: t(`${p}.saved`),
    failed: t(`${p}.failed`),
    previewFailed: t(`${p}.previewFailed`),
    importFailed: t(`${p}.importFailed`),
    noFiles: t(`${p}.noFiles`),
    confirmHint: t(`${p}.confirmHint`),
    row: t(`${p}.row`),
    status: t(`${p}.status`),
    titleColumn: t(`${p}.titleColumn`),
    issues: t(`${p}.issues`),
  };
}
