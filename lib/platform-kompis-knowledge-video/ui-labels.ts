import type { Translator } from "@/lib/i18n/translate";

export type KompisKnowledgeVideoAdminLabels = {
  tabVideos: string;
  tabEvolution: string;
  tabClassification: string;
  title: string;
  subtitle: string;
  sqlPendingTitle: string;
  sqlPendingBody: string;
  emptyTitle: string;
  emptyBody: string;
  emptyCta: string;
  retry: string;
  createTitle: string;
  fieldTitle: string;
  fieldDescription: string;
  fieldYoutubeId: string;
  fieldProductRefs: string;
  fieldPanelRefs: string;
  sourceYoutube: string;
  sourceUpload: string;
  previewAudiences: string;
  publishInternal: string;
  publishPublic: string;
  approvePublic: string;
  updateTargeting: string;
  fieldLocales: string;
  localesHint: string;
  archive: string;
  replaceVersion: string;
  publicRequiresApproval: string;
  uploadProgress: string;
  validationError: string;
  cancel: string;
  duration: string;
  status: string;
  openPreview: string;
  merchantIsolationNote: string;
  classificationTitle: string;
  classificationSubtitle: string;
  classificationEmpty: string;
  classifySave: string;
  noAutoPublishNote: string;
};

export function buildKompisKnowledgeVideoAdminLabels(
  t: Translator,
): KompisKnowledgeVideoAdminLabels {
  const p = "platform.platformKompis.knowledgeVideo";
  return {
    tabVideos: t(`${p}.tabVideos`),
    tabEvolution: t(`${p}.tabEvolution`),
    tabClassification: t(`${p}.tabClassification`),
    title: t(`${p}.title`),
    subtitle: t(`${p}.subtitle`),
    sqlPendingTitle: t(`${p}.sqlPendingTitle`),
    sqlPendingBody: t(`${p}.sqlPendingBody`),
    emptyTitle: t(`${p}.emptyTitle`),
    emptyBody: t(`${p}.emptyBody`),
    emptyCta: t(`${p}.emptyCta`),
    retry: t(`${p}.retry`),
    createTitle: t(`${p}.createTitle`),
    fieldTitle: t(`${p}.fieldTitle`),
    fieldDescription: t(`${p}.fieldDescription`),
    fieldYoutubeId: t(`${p}.fieldYoutubeId`),
    fieldProductRefs: t(`${p}.fieldProductRefs`),
    fieldPanelRefs: t(`${p}.fieldPanelRefs`),
    sourceYoutube: t(`${p}.sourceYoutube`),
    sourceUpload: t(`${p}.sourceUpload`),
    previewAudiences: t(`${p}.previewAudiences`),
    publishInternal: t(`${p}.publishInternal`),
    publishPublic: t(`${p}.publishPublic`),
    approvePublic: t(`${p}.approvePublic`),
    updateTargeting: t(`${p}.updateTargeting`),
    fieldLocales: t(`${p}.fieldLocales`),
    localesHint: t(`${p}.localesHint`),
    archive: t(`${p}.archive`),
    replaceVersion: t(`${p}.replaceVersion`),
    publicRequiresApproval: t(`${p}.publicRequiresApproval`),
    uploadProgress: t(`${p}.uploadProgress`),
    validationError: t(`${p}.validationError`),
    cancel: t(`${p}.cancel`),
    duration: t(`${p}.duration`),
    status: t(`${p}.status`),
    openPreview: t(`${p}.openPreview`),
    merchantIsolationNote: t(`${p}.merchantIsolationNote`),
    classificationTitle: t(`${p}.classificationTitle`),
    classificationSubtitle: t(`${p}.classificationSubtitle`),
    classificationEmpty: t(`${p}.classificationEmpty`),
    classifySave: t(`${p}.classifySave`),
    noAutoPublishNote: t(`${p}.noAutoPublishNote`),
  };
}
