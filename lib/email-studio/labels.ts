import type { Locale } from "@/lib/i18n/config";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { createTranslator } from "@/lib/i18n/translate";

const NS = "customerApp.salesPartnerCommercial.emailStudio";

export type EmailStudioLabels = {
  title: string;
  subtitle: string;
  libraryTitle: string;
  librarySearch: string;
  librarySearchPlaceholder: string;
  filterAll: string;
  customize: string;
  backToLibrary: string;
  originalBadge: string;
  draftBadge: string;
  activeBadge: string;
  originalNote: string;
  draftNote: string;
  activeNote: string;
  transportBlocked: string;
  persistenceBlocked: string;
  publishBlocked: string;
  testSendBlocked: string;
  footerLocked: string;
  senderName: string;
  subject: string;
  preheader: string;
  heading: string;
  body: string;
  ctaLabel: string;
  signature: string;
  insertVariable: string;
  addSection: string;
  sectionsTitle: string;
  previewDesktop: string;
  previewMobile: string;
  previewPlain: string;
  previewFrom: string;
  previewSubject: string;
  saveDraft: string;
  activate: string;
  sendTest: string;
  restoreOriginal: string;
  restoreConfirm: string;
  previewAction: string;
  cancel: string;
  history: string;
  required: string;
  optional: string;
  sectionLocked: string;
  moveUp: string;
  moveDown: string;
  removeSection: string;
  syntheticNote: string;
  allLanguages: string;
  languageFilter: string;
  localeCount: string;
  missingTranslation: string;
  duplicateSection: string;
  hideSection: string;
  showSection: string;
  brandColors: string;
  headerBackground: string;
  canvasBackground: string;
  bodyBackground: string;
  headingColor: string;
  bodyColor: string;
  buttonBackground: string;
  buttonTextColor: string;
  fontFamily: string;
  fontSystem: string;
  fontSerif: string;
  fontRounded: string;
  logoUpload: string;
  logoUploadBlocked: string;
  logoUseBranding: string;
  logoRemove: string;
  resetDesign: string;
  kompisTitle: string;
  kompisSubtitle: string;
  kompisImprove: string;
  kompisTranslate: string;
  kompisProfessional: string;
  kompisPersonal: string;
  kompisShorter: string;
  kompisSubject: string;
  kompisAccept: string;
  kompisReject: string;
  kompisMockNote: string;
  senderSettingsTitle: string;
  senderSettingsNote: string;
  undo: string;
  redo: string;
  hiddenSection: string;
  contrastWarning: string;
  fullPreview: string;
  fullPreviewBlocked: string;
  variables: Record<string, string>;
  sectionTypes: Record<string, string>;
  categories: Record<string, string>;
};

export function buildEmailStudioLabels(
  t: (key: string) => string,
): EmailStudioLabels {
  return {
    title: t(`${NS}.title`),
    subtitle: t(`${NS}.subtitle`),
    libraryTitle: t(`${NS}.libraryTitle`),
    librarySearch: t(`${NS}.librarySearch`),
    librarySearchPlaceholder: t(`${NS}.librarySearchPlaceholder`),
    filterAll: t(`${NS}.filterAll`),
    customize: t(`${NS}.customize`),
    backToLibrary: t(`${NS}.backToLibrary`),
    originalBadge: t(`${NS}.originalBadge`),
    draftBadge: t(`${NS}.draftBadge`),
    activeBadge: t(`${NS}.activeBadge`),
    originalNote: t(`${NS}.originalNote`),
    draftNote: t(`${NS}.draftNote`),
    activeNote: t(`${NS}.activeNote`),
    transportBlocked: t(`${NS}.transportBlocked`),
    persistenceBlocked: t(`${NS}.persistenceBlocked`),
    publishBlocked: t(`${NS}.publishBlocked`),
    testSendBlocked: t(`${NS}.testSendBlocked`),
    footerLocked: t(`${NS}.footerLocked`),
    senderName: t(`${NS}.senderName`),
    subject: t(`${NS}.subject`),
    preheader: t(`${NS}.preheader`),
    heading: t(`${NS}.heading`),
    body: t(`${NS}.body`),
    ctaLabel: t(`${NS}.ctaLabel`),
    signature: t(`${NS}.signature`),
    insertVariable: t(`${NS}.insertVariable`),
    addSection: t(`${NS}.addSection`),
    sectionsTitle: t(`${NS}.sectionsTitle`),
    previewDesktop: t(`${NS}.previewDesktop`),
    previewMobile: t(`${NS}.previewMobile`),
    previewPlain: t(`${NS}.previewPlain`),
    previewFrom: t(`${NS}.previewFrom`),
    previewSubject: t(`${NS}.previewSubject`),
    saveDraft: t(`${NS}.saveDraft`),
    activate: t(`${NS}.activate`),
    sendTest: t(`${NS}.sendTest`),
    restoreOriginal: t(`${NS}.restoreOriginal`),
    restoreConfirm: t(`${NS}.restoreConfirm`),
    previewAction: t(`${NS}.previewAction`),
    cancel: t(`${NS}.cancel`),
    history: t(`${NS}.history`),
    required: t(`${NS}.required`),
    optional: t(`${NS}.optional`),
    sectionLocked: t(`${NS}.sectionLocked`),
    moveUp: t(`${NS}.moveUp`),
    moveDown: t(`${NS}.moveDown`),
    removeSection: t(`${NS}.removeSection`),
    syntheticNote: t(`${NS}.syntheticNote`),
    allLanguages: t(`${NS}.allLanguages`),
    languageFilter: t(`${NS}.languageFilter`),
    localeCount: t(`${NS}.localeCount`),
    missingTranslation: t(`${NS}.missingTranslation`),
    duplicateSection: t(`${NS}.duplicateSection`),
    hideSection: t(`${NS}.hideSection`),
    showSection: t(`${NS}.showSection`),
    brandColors: t(`${NS}.brandColors`),
    headerBackground: t(`${NS}.headerBackground`),
    canvasBackground: t(`${NS}.canvasBackground`),
    bodyBackground: t(`${NS}.bodyBackground`),
    headingColor: t(`${NS}.headingColor`),
    bodyColor: t(`${NS}.bodyColor`),
    buttonBackground: t(`${NS}.buttonBackground`),
    buttonTextColor: t(`${NS}.buttonTextColor`),
    fontFamily: t(`${NS}.fontFamily`),
    fontSystem: t(`${NS}.fontSystem`),
    fontSerif: t(`${NS}.fontSerif`),
    fontRounded: t(`${NS}.fontRounded`),
    logoUpload: t(`${NS}.logoUpload`),
    logoUploadBlocked: t(`${NS}.logoUploadBlocked`),
    logoUseBranding: t(`${NS}.logoUseBranding`),
    logoRemove: t(`${NS}.logoRemove`),
    resetDesign: t(`${NS}.resetDesign`),
    kompisTitle: t(`${NS}.kompisTitle`),
    kompisSubtitle: t(`${NS}.kompisSubtitle`),
    kompisImprove: t(`${NS}.kompisImprove`),
    kompisTranslate: t(`${NS}.kompisTranslate`),
    kompisProfessional: t(`${NS}.kompisProfessional`),
    kompisPersonal: t(`${NS}.kompisPersonal`),
    kompisShorter: t(`${NS}.kompisShorter`),
    kompisSubject: t(`${NS}.kompisSubject`),
    kompisAccept: t(`${NS}.kompisAccept`),
    kompisReject: t(`${NS}.kompisReject`),
    kompisMockNote: t(`${NS}.kompisMockNote`),
    senderSettingsTitle: t(`${NS}.senderSettingsTitle`),
    senderSettingsNote: t(`${NS}.senderSettingsNote`),
    undo: t(`${NS}.undo`),
    redo: t(`${NS}.redo`),
    hiddenSection: t(`${NS}.hiddenSection`),
    contrastWarning: t(`${NS}.contrastWarning`),
    fullPreview: t(`${NS}.fullPreview`),
    fullPreviewBlocked: t(`${NS}.fullPreviewBlocked`),
    variables: {
      first_name: t(`${NS}.variables.first_name`),
      company_name: t(`${NS}.variables.company_name`),
      product_name: t(`${NS}.variables.product_name`),
      commission_amount: t(`${NS}.variables.commission_amount`),
      sale_amount: t(`${NS}.variables.sale_amount`),
      sale_reference: t(`${NS}.variables.sale_reference`),
      personal_sales_link: t(`${NS}.variables.personal_sales_link`),
      seller_panel: t(`${NS}.variables.seller_panel`),
      support_link: t(`${NS}.variables.support_link`),
      settlement_reference: t(`${NS}.variables.settlement_reference`),
    },
    sectionTypes: {
      logo: t(`${NS}.sectionTypes.logo`),
      heading: t(`${NS}.sectionTypes.heading`),
      text: t(`${NS}.sectionTypes.text`),
      image: t(`${NS}.sectionTypes.image`),
      button: t(`${NS}.sectionTypes.button`),
      product_card: t(`${NS}.sectionTypes.product_card`),
      commission: t(`${NS}.sectionTypes.commission`),
      stats: t(`${NS}.sectionTypes.stats`),
      social: t(`${NS}.sectionTypes.social`),
      divider: t(`${NS}.sectionTypes.divider`),
      contact: t(`${NS}.sectionTypes.contact`),
      signature: t(`${NS}.sectionTypes.signature`),
      aipify_footer: t(`${NS}.sectionTypes.aipify_footer`),
    },
    categories: {
      lifecycle: t(`${NS}.categories.lifecycle`),
      academy: t(`${NS}.categories.academy`),
      commission: t(`${NS}.categories.commission`),
      payment: t(`${NS}.categories.payment`),
      capacity: t(`${NS}.categories.capacity`),
      communication: t(`${NS}.categories.communication`),
      subscription: t(`${NS}.categories.subscription`),
      optional: t(`${NS}.categories.optional`),
    },
  };
}

export async function getEmailStudioLabels(locale: Locale): Promise<EmailStudioLabels> {
  const dict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners"]);
  return buildEmailStudioLabels(createTranslator(dict));
}
