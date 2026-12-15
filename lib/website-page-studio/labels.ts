/**
 * Page Studio / Intelligent Page Studio customer-facing labels.
 */

import type { Translator } from "@/lib/i18n/translate";

export type WebsitePageStudioLabels = {
  title: string;
  description: string;
  intentPlaceholder: string;
  generate: string;
  generating: string;
  revise: string;
  translate: string;
  save: string;
  saving: string;
  preview: string;
  previewDesktop: string;
  previewTablet: string;
  previewMobile: string;
  previewFull: string;
  approvalRequired: string;
  requestPublish: string;
  entitlementRequired: string;
  emptyTitle: string;
  emptyBody: string;
  generateError: string;
  saveError: string;
  loadError: string;
  draftSaved: string;
  footerLocked: string;
  sectionsTitle: string;
  contentTitle: string;
  designTitle: string;
  kompisHelp: string;
  statusDraft: string;
  publishedRemains: string;
  noDelete: string;
  seoTitle: string;
  seoDescription: string;
  unsavedWarning: string;
  prepareCandidate: string;
  publishYesGated: string;
  rollbackYesGated: string;
  mediaAttach: string;
  productOfAipify: string;
};

export function buildWebsitePageStudioLabels(t: Translator): WebsitePageStudioLabels {
  const p = "customerApp.websitePageStudio";
  return {
    title: t(`${p}.title`),
    description: t(`${p}.description`),
    intentPlaceholder: t(`${p}.intentPlaceholder`),
    generate: t(`${p}.generate`),
    generating: t(`${p}.generating`),
    revise: t(`${p}.revise`),
    translate: t(`${p}.translate`),
    save: t(`${p}.save`),
    saving: t(`${p}.saving`),
    preview: t(`${p}.preview`),
    previewDesktop: t(`${p}.previewDesktop`),
    previewTablet: t(`${p}.previewTablet`),
    previewMobile: t(`${p}.previewMobile`),
    previewFull: t(`${p}.previewFull`),
    approvalRequired: t(`${p}.approvalRequired`),
    requestPublish: t(`${p}.requestPublish`),
    entitlementRequired: t(`${p}.entitlementRequired`),
    emptyTitle: t(`${p}.emptyTitle`),
    emptyBody: t(`${p}.emptyBody`),
    generateError: t(`${p}.generateError`),
    saveError: t(`${p}.saveError`),
    loadError: t(`${p}.loadError`),
    draftSaved: t(`${p}.draftSaved`),
    footerLocked: t(`${p}.footerLocked`),
    sectionsTitle: t(`${p}.sectionsTitle`),
    contentTitle: t(`${p}.contentTitle`),
    designTitle: t(`${p}.designTitle`),
    kompisHelp: t(`${p}.kompis.helpHint`),
    statusDraft: t(`${p}.statusDraft`),
    publishedRemains: t(`${p}.publishedRemains`),
    noDelete: t(`${p}.noDelete`),
    seoTitle: t(`${p}.seoTitle`),
    seoDescription: t(`${p}.seoDescription`),
    unsavedWarning: t(`${p}.unsavedWarning`),
    prepareCandidate: t(`${p}.prepareCandidate`),
    publishYesGated: t(`${p}.publishYesGated`),
    rollbackYesGated: t(`${p}.rollbackYesGated`),
    mediaAttach: t(`${p}.mediaAttach`),
    productOfAipify: t("branding.productOfAipify"),
  };
}
