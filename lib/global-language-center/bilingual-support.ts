/**
 * Bilingual Support preview contract — mock translation only.
 * Never sends email. Never forwards credentials/tokens to a provider.
 */

import { resolveEmailRecipientLocale } from "./email-locale";
import { runTranslationBatch } from "./translation-adapter";
import { buildSourceFingerprint } from "./translation-status";

const CREDENTIAL_PATTERN =
  /(api[_-]?key|password|token|bearer\s+[a-z0-9._-]+|-----begin)/i;

export type BilingualSupportPreviewInput = {
  originalText: string;
  originalLocaleId?: string | null;
  staffUiLocale: string;
  recipientPreferredLocale?: string | null;
  organizationDefaultLocale?: string | null;
};

export type BilingualSupportPreview = {
  originalText: string;
  originalLocaleId: string;
  staffUiLocale: string;
  recipientLocaleId: string;
  machineViewForStaff: string | null;
  draftReplyForRecipient: string | null;
  redacted: boolean;
  sendAllowed: false;
  providerMode: "mock";
  notes: string[];
};

export function previewBilingualSupportMessage(
  input: BilingualSupportPreviewInput,
): BilingualSupportPreview {
  const notes: string[] = [];
  const redacted = CREDENTIAL_PATTERN.test(input.originalText);
  const safeText = redacted
    ? "[redacted — credentials or tokens removed before translation]"
    : input.originalText;

  if (redacted) notes.push("sensitive_content_redacted");

  const recipient = resolveEmailRecipientLocale({
    recipientPreferredLocale: input.recipientPreferredLocale,
    organizationDefaultLocale: input.organizationDefaultLocale,
    senderUiLocale: input.staffUiLocale,
  });

  const originalLocaleId = input.originalLocaleId?.trim() || "und";

  if (redacted) {
    return {
      originalText: input.originalText,
      originalLocaleId,
      staffUiLocale: input.staffUiLocale,
      recipientLocaleId: recipient.localeId,
      machineViewForStaff: null,
      draftReplyForRecipient: null,
      redacted: true,
      sendAllowed: false,
      providerMode: "mock",
      notes,
    };
  }

  const unit = {
    objectFamilyId: "support_message",
    localeId: originalLocaleId,
    status: "missing" as const,
    source: buildSourceFingerprint({
      namespace: "support",
      key: "message",
      sourceLocaleId: originalLocaleId === "und" ? "en" : originalLocaleId,
      sourceVersion: "preview",
      sourceText: safeText,
    }),
    translatedVersion: null,
    translatedHash: null,
    locked: false,
    updatedAt: null,
  };

  const staffView = runTranslationBatch({
    targetLocaleId: input.staffUiLocale,
    units: [unit],
  });
  const recipientDraft = runTranslationBatch({
    targetLocaleId: recipient.localeId,
    units: [unit],
  });

  notes.push("mock_translation_only");
  notes.push("send_blocked_until_owner_yes");

  return {
    originalText: input.originalText,
    originalLocaleId,
    staffUiLocale: input.staffUiLocale,
    recipientLocaleId: recipient.localeId,
    machineViewForStaff: staffView.outputs[0]?.text ?? null,
    draftReplyForRecipient: recipientDraft.outputs[0]?.text ?? null,
    redacted: false,
    sendAllowed: false,
    providerMode: "mock",
    notes,
  };
}
