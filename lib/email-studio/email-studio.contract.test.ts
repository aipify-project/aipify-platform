import assert from "node:assert/strict";
import {
  EMAIL_STUDIO_PERSISTENCE_ACTIVATED,
  EMAIL_STUDIO_PUBLISH_ACTIVATED,
  EMAIL_STUDIO_TEST_SEND_ACTIVATED,
  assertAipifyFooterLocked,
  createEmailStudioDraftFromTemplate,
  gateEmailStudioActivate,
  gateEmailStudioSaveDraft,
  gateEmailStudioTestSend,
  moveSection,
  previewEmailStudioDraft,
  removeOptionalSection,
} from "./index";
import { listMerchantProgramEmailTemplates } from "@/lib/sales-partner-commercial-product/email-templates";
import { salesPartnerEmailSendGates } from "@/lib/sales-partner-commercial-product/email-engine";

assert.equal(EMAIL_STUDIO_PERSISTENCE_ACTIVATED, false);
assert.equal(EMAIL_STUDIO_PUBLISH_ACTIVATED, false);
assert.equal(EMAIL_STUDIO_TEST_SEND_ACTIVATED, false);
assert.equal(gateEmailStudioSaveDraft().allowed, false);
assert.equal(gateEmailStudioActivate().allowed, false);
assert.equal(gateEmailStudioTestSend().allowed, false);
assert.equal(salesPartnerEmailSendGates().productionSend, false);
assert.equal(salesPartnerEmailSendGates().stagingSend, false);

const templates = listMerchantProgramEmailTemplates();
assert.ok(templates.length >= 10);

const draft = createEmailStudioDraftFromTemplate(templates[0]!.key, "no", "NETTSTED_NAVN");
assert.ok(draft);
assert.equal(draft!.templateKey, templates[0]!.key);
assert.equal(draft!.versionStatus, "original");
assert.equal(assertAipifyFooterLocked(draft!.sections), true);

const footer = draft!.sections.find((s) => s.type === "aipify_footer")!;
const without = removeOptionalSection(draft!.sections, footer.id);
assert.equal(without.length, draft!.sections.length);
assert.equal(assertAipifyFooterLocked(without), true);
assert.equal(moveSection(draft!.sections, footer.id, "up").at(-1)?.type, "aipify_footer");

const editable = createEmailStudioDraftFromTemplate(templates[0]!.key, "en", "NETTSTED_NAVN")!;
editable.subject = "Custom subject for preview";
editable.body = "Custom body for preview";
editable.ctaLabel = "Open panel";
editable.signature = "Kind regards,\nNETTSTED_NAVN";
const preview = previewEmailStudioDraft({ draft: editable });
assert.equal(preview.ok, true);
if (preview.ok) {
  assert.equal(preview.footerLocked, true);
  assert.match(preview.subject, /Custom subject/);
  assert.match(preview.html, /Custom body for preview/);
  assert.match(preview.html, /Aipify|aipify/i);
  assert.match(preview.plainText, /Aipify|Product of Aipify/i);
  assert.equal(preview.sendActivated, false);
}

console.log("email-studio.contract.test.ts: PASS");
