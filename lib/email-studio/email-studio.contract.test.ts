import assert from "node:assert/strict";
import {
  EMAIL_STUDIO_ADDABLE_SECTION_TYPES,
  EMAIL_STUDIO_PERSISTENCE_ACTIVATED,
  EMAIL_STUDIO_PUBLISH_ACTIVATED,
  EMAIL_STUDIO_TEST_SEND_ACTIVATED,
  addSection,
  assertAipifyFooterLocked,
  buildEmailStudioKompisSuggestion,
  buildEmailStudioLibraryLocaleCounts,
  buildEmailStudioSenderStatus,
  compareEmailStudioDrafts,
  createEmailStudioDraftFromTemplate,
  duplicateSection,
  emailStudioKompisProviderContract,
  evaluateEmailStudioContrast,
  filterTemplatesByLocaleAvailability,
  gateEmailStudioActivate,
  gateEmailStudioSaveDraft,
  gateEmailStudioTestSend,
  getEmailStudioDeliveryAnalytics,
  moveSection,
  previewEmailStudioDraft,
  removeOptionalSection,
  resolveStudioCompanyDisplayName,
  sanitizeEmailStudioDesign,
  toggleSectionVisibility,
  validateEmailStudioActivation,
} from "./index";
import { gateEmailStudioBrandingLogoUpload } from "./branding-logo";
import { prepareEmailStudioTestSend } from "./test-send";
import { listMerchantProgramEmailTemplates } from "@/lib/sales-partner-commercial-product/email-templates";
import { salesPartnerEmailSendGates } from "@/lib/sales-partner-commercial-product/email-engine";

assert.equal(EMAIL_STUDIO_PERSISTENCE_ACTIVATED, true);
assert.equal(EMAIL_STUDIO_PUBLISH_ACTIVATED, true);
assert.equal(EMAIL_STUDIO_TEST_SEND_ACTIVATED, false);
assert.equal(gateEmailStudioSaveDraft().allowed, true);
assert.equal(gateEmailStudioActivate().allowed, true);
assert.equal(gateEmailStudioTestSend().allowed, false);
assert.equal(salesPartnerEmailSendGates().productionSend, false);
assert.equal(salesPartnerEmailSendGates().stagingSend, false);

assert.equal(resolveStudioCompanyDisplayName("NETTSTED_NAVN"), "Your company");
assert.equal(resolveStudioCompanyDisplayName("NETTSTED"), "Your company");
assert.equal(resolveStudioCompanyDisplayName("UnoNight"), "UnoNight");
assert.equal(
  resolveStudioCompanyDisplayName("NETTSTED_NAVN", "Bedriften din"),
  "Bedriften din",
);
assert.equal(
  resolveStudioCompanyDisplayName("Kind regards,\nNETTSTED_NAVN", "Bedriften din"),
  "Kind regards,\nBedriften din",
);

const templates = listMerchantProgramEmailTemplates();
assert.ok(templates.length >= 10);

const draft = createEmailStudioDraftFromTemplate(templates[0]!.key, "no", "NETTSTED_NAVN");
assert.ok(draft);
const missingLocaleDraft = createEmailStudioDraftFromTemplate(templates[0]!.key, "de", "NETTSTED_NAVN");
assert.ok(missingLocaleDraft);
assert.equal(missingLocaleDraft!.subject, "");
assert.equal(missingLocaleDraft!.body, "");
assert.equal(missingLocaleDraft!.ctaLabel, "");
assert.notEqual(missingLocaleDraft!.subject, draft!.subject);
const missingLocalePreview = previewEmailStudioDraft({
  draft: missingLocaleDraft!,
  companyFallback: "Your company",
  programFallback: "Seller Program",
});
assert.equal(missingLocalePreview.ok, false);
if (!missingLocalePreview.ok) {
  assert.equal(missingLocalePreview.reason, "missing_locale_copy");
}
assert.equal(draft!.templateKey, templates[0]!.key);
assert.equal(draft!.versionStatus, "original");
assert.equal(draft!.senderDisplayName, "Your company");
assert.equal(draft!.signature, "Your company");
assert.doesNotMatch(draft!.senderDisplayName, /NETTSTED/i);
assert.equal(assertAipifyFooterLocked(draft!.sections), true);
assert.equal(EMAIL_STUDIO_ADDABLE_SECTION_TYPES.length, 12);

const footer = draft!.sections.find((s) => s.type === "aipify_footer")!;
const without = removeOptionalSection(draft!.sections, footer.id);
assert.equal(without.length, draft!.sections.length);
assert.equal(assertAipifyFooterLocked(without), true);
assert.equal(moveSection(draft!.sections, footer.id, "up").at(-1)?.type, "aipify_footer");

let sections = draft!.sections;
for (const type of EMAIL_STUDIO_ADDABLE_SECTION_TYPES) {
  if (sections.some((s) => s.type === type)) continue;
  sections = addSection(sections, type);
}
assert.ok(sections.some((s) => s.type === "product_card"));
assert.ok(sections.some((s) => s.type === "commission"));
assert.ok(sections.some((s) => s.type === "stats"));
assert.ok(sections.some((s) => s.type === "social"));
assert.ok(sections.some((s) => s.type === "divider"));
assert.ok(sections.some((s) => s.type === "contact"));
assert.equal(assertAipifyFooterLocked(sections), true);

const textId = sections.find((s) => s.type === "text")!.id;
const duplicated = duplicateSection(sections, textId);
assert.ok(duplicated.length > sections.length);
const hidden = toggleSectionVisibility(duplicated, textId);
assert.equal(hidden.find((s) => s.id === textId)?.visible, false);

const editable = createEmailStudioDraftFromTemplate(templates[0]!.key, "en", "Demo Company")!;
editable.subject = "Custom subject for preview";
editable.body = "Custom body for preview";
editable.ctaLabel = "Open panel";
editable.signature = "Kind regards,\nDemo Company";
editable.design = sanitizeEmailStudioDesign({
  headerBackground: "#136a51",
  buttonBackground: "#136a51",
  canvasBackground: "#F7F6F3",
});
const preview = previewEmailStudioDraft({
  draft: editable,
  branding: {
    companyName: "Demo Company",
    programName: "Seller Program",
    logoPath: null,
    primaryColor: "#7453dc",
    secondaryColor: "#6366F1",
    websiteUrl: null,
    supportContact: null,
    senderDisplayName: "Demo Company",
    replyToEmail: null,
    customFromAllowed: false,
    termsUrl: null,
    privacyUrl: null,
    socialLinks: [],
    programLocales: ["en", "no"],
    defaultLocale: "en",
    allowRemoveVendorAttribution: false,
  },
});
assert.equal(preview.ok, true);
if (preview.ok) {
  assert.equal(preview.footerLocked, true);
  assert.match(preview.subject, /Custom subject/);
  assert.match(preview.html, /Custom body for preview/);
  assert.match(preview.html, /#136a51/);
  assert.match(preview.html, /Demo Company|DC/);
  assert.doesNotMatch(preview.html, /NETTSTED_NAVN/);
  assert.doesNotMatch(preview.plainText, /NETTSTED_NAVN/);
  assert.match(preview.html, /Aipify|aipify/i);
  assert.match(preview.plainText, /Aipify|Product of Aipify/i);
  assert.equal(preview.sendActivated, false);
}

const placeholderDraft = createEmailStudioDraftFromTemplate(
  templates[0]!.key,
  "no",
  "NETTSTED_NAVN",
)!;
placeholderDraft.signature = "Med vennlig hilsen,\nNETTSTED_NAVN";
const noPreview = previewEmailStudioDraft({
  draft: placeholderDraft,
  branding: {
    companyName: "NETTSTED_NAVN",
    programName: "NETTSTED",
    logoPath: null,
    primaryColor: "#7453dc",
    secondaryColor: "#6366F1",
    websiteUrl: null,
    supportContact: null,
    senderDisplayName: "NETTSTED_NAVN",
    replyToEmail: null,
    customFromAllowed: false,
    termsUrl: null,
    privacyUrl: null,
    socialLinks: [],
    programLocales: ["no", "en"],
    defaultLocale: "no",
    allowRemoveVendorAttribution: false,
  },
  companyFallback: "Bedriften din",
  programFallback: "Selgerprogram",
});
assert.equal(noPreview.ok, true);
if (noPreview.ok) {
  assert.doesNotMatch(noPreview.html, /NETTSTED/i);
  assert.doesNotMatch(noPreview.plainText, /NETTSTED/i);
  assert.match(noPreview.html, /Bedriften din/);
  assert.doesNotMatch(noPreview.html, /Your company/);
}

const counts = buildEmailStudioLibraryLocaleCounts();
assert.ok(counts.uniqueTemplates >= 10);
assert.ok(counts.byLocale.length >= 6);
const filteredNo = filterTemplatesByLocaleAvailability("no", templates);
assert.ok(filteredNo.length > 0);
const filteredAll = filterTemplatesByLocaleAvailability("all", templates);
assert.equal(filteredAll.length, templates.length);

const kompis = buildEmailStudioKompisSuggestion({
  action: "more_professional",
  field: "body",
  text: "Hey, thanks for joining.",
  targetLocale: "en",
});
assert.equal(kompis.provider, "mock");
assert.equal(kompis.paidCall, false);
assert.ok(kompis.suggested.length > 0);
assert.match(kompis.suggested, /Hello|Thank you|joining/i);

const translate = buildEmailStudioKompisSuggestion({
  action: "translate",
  field: "body",
  text: "Welcome to the seller program.",
  targetLocale: "no",
});
assert.equal(translate.provider, "mock");
assert.match(translate.suggested, /\[NO draft\]/);
const missingTranslateLocale = buildEmailStudioKompisSuggestion({
  action: "translate",
  field: "body",
  text: "Welcome to the seller program.",
});
assert.equal(missingTranslateLocale.suggested, "Welcome to the seller program.");
assert.doesNotMatch(missingTranslateLocale.suggested, /\[EN draft\]/);
assert.equal(translate.paidActivated, false);
assert.equal(emailStudioKompisProviderContract().executesPaidCalls, false);
assert.equal(emailStudioKompisProviderContract().compileTimePaidActivated, false);
assert.equal(emailStudioKompisProviderContract().intelligenceTask, "email_draft");
assert.equal(emailStudioKompisProviderContract().selectedProfileId, "aipify-balanced");
assert.equal(emailStudioKompisProviderContract().providerKey, "managed-balanced");

const contrast = evaluateEmailStudioContrast(editable.design);
assert.equal(typeof contrast.allAaPass, "boolean");
assert.ok(contrast.pairs.length >= 4);

const activation = validateEmailStudioActivation(editable);
assert.equal(activation.ok, true);

const compare = compareEmailStudioDrafts(editable, {
  ...editable,
  subject: "Changed subject",
});
assert.equal(compare.changedCount >= 1, true);

const analytics = getEmailStudioDeliveryAnalytics();
assert.equal(analytics.note, "metrics_unavailable_until_delivery_source");
assert.ok(analytics.metrics.every((m) => m.availability === "unavailable" && m.value === null));

const sender = buildEmailStudioSenderStatus(null);
assert.equal(sender.dnsWritesAllowed, false);
assert.equal(sender.verifyActionAllowed, false);

const logoGate = gateEmailStudioBrandingLogoUpload();
assert.equal(typeof logoGate.ok, "boolean");

const testPrep = prepareEmailStudioTestSend({
  draft: editable,
  recipient: "owner@example.com",
});
assert.equal(testPrep.ok, false);
if (!testPrep.ok) {
  assert.ok(testPrep.reason === "test_send_closed" || testPrep.reason === "transport_closed");
}

console.log("email-studio.contract.test.ts: PASS");
