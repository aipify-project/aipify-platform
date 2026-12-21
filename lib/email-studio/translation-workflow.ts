/**
 * Email Studio ↔ Language Center translation workflow (Agent 3).
 * Produces reviewed locale variants; never auto-activates or sends.
 */

import { buildEmailStudioKompisSuggestion } from "./kompis-assist";
import type { EmailStudioDraft } from "./types";
import { planEmailStudioLocale } from "@/lib/global-language-center/email-studio-locale";
import { CORE_LOCALES, EXTENDED_LOCALES, type Locale } from "@/lib/i18n/config";

export const EMAIL_STUDIO_TRANSLATION_WORKFLOW_VERSION = "1.0.0" as const;

export type EmailStudioTranslationField = "subject" | "heading" | "body" | "ctaLabel" | "signature";

export type EmailStudioLocaleVariant = {
  locale: string;
  fields: Record<EmailStudioTranslationField, string>;
  status: "draft" | "reviewed" | "approved";
  source: "kompis_mock" | "manual" | "original";
  localePlan: ReturnType<typeof planEmailStudioLocale>;
};

export function emailStudioTranslationLocales(): readonly Locale[] {
  return [...CORE_LOCALES, ...EXTENDED_LOCALES] as Locale[];
}

/**
 * Build a draft locale variant from an English (or source) working draft.
 * Uses Kompis mock translate — paid provider remains gated.
 */
export function draftEmailStudioLocaleVariant(input: {
  sourceDraft: EmailStudioDraft;
  targetLocale: string;
}): EmailStudioLocaleVariant {
  const fields: Record<EmailStudioTranslationField, string> = {
    subject: "",
    heading: "",
    body: "",
    ctaLabel: "",
    signature: "",
  };

  for (const field of Object.keys(fields) as EmailStudioTranslationField[]) {
    const original = input.sourceDraft[field] ?? "";
    if (input.targetLocale === input.sourceDraft.locale) {
      fields[field] = original;
      continue;
    }
    const suggestion = buildEmailStudioKompisSuggestion({
      action: "translate",
      field: field === "ctaLabel" ? "body" : field === "signature" ? "signature" : field,
      text: original,
      targetLocale: input.targetLocale,
    });
    fields[field] = suggestion.suggested;
  }

  return {
    locale: input.targetLocale,
    fields,
    status: "draft",
    source: input.targetLocale === input.sourceDraft.locale ? "original" : "kompis_mock",
    localePlan: planEmailStudioLocale({
      recipientPreferredLocale: input.targetLocale,
      organizationDefaultLocale: input.sourceDraft.locale,
      senderUiLocale: input.sourceDraft.locale,
    }),
  };
}

export function applyLocaleVariantToDraft(
  draft: EmailStudioDraft,
  variant: EmailStudioLocaleVariant,
): EmailStudioDraft {
  return {
    ...draft,
    locale: variant.locale,
    subject: variant.fields.subject,
    heading: variant.fields.heading,
    body: variant.fields.body,
    ctaLabel: variant.fields.ctaLabel,
    signature: variant.fields.signature,
    versionStatus: "draft",
  };
}

export function markEmailStudioTranslationReviewed(
  variant: EmailStudioLocaleVariant,
): EmailStudioLocaleVariant {
  return { ...variant, status: "reviewed" };
}

export function markEmailStudioTranslationApproved(
  variant: EmailStudioLocaleVariant,
): EmailStudioLocaleVariant {
  return { ...variant, status: "approved" };
}

export function buildAllLocaleTranslationDrafts(
  sourceDraft: EmailStudioDraft,
  locales: readonly string[] = emailStudioTranslationLocales(),
): readonly EmailStudioLocaleVariant[] {
  return locales.map((locale) =>
    draftEmailStudioLocaleVariant({ sourceDraft, targetLocale: locale }),
  );
}
