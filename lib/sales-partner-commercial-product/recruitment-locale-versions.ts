/**
 * Presentation-layer locale versions for one merchant recruitment identity.
 * Shared program identity stays on RecruitmentLandingDraft; localizable fields
 * are keyed by Locale. Persistence / publish remains Agent 4 Core contract.
 */

import {
  CUSTOMER_ACTIVE_LOCALE_ORDER,
  type CustomerActiveLocale,
} from "@/lib/i18n/customer-active-locale-registry";
import type { Locale } from "@/lib/i18n/config";

export type RecruitmentLocaleContent = {
  programDisplayName: string;
  headline: string;
  intro: string;
  benefitsText: string;
  termsUrl: string;
  privacyUrl: string;
  /** Per-language draft status — independent of other locales. */
  status: "draft" | "published";
};

export type RecruitmentLocaleVersionMap = Partial<Record<Locale, RecruitmentLocaleContent>>;

/** Editable recruitment content locales — dynamic customer-active registry only. */
export const RECRUITMENT_EDITABLE_LOCALES: readonly CustomerActiveLocale[] =
  CUSTOMER_ACTIVE_LOCALE_ORDER;

/** Kompis translate remains fail-closed until shared Core runtime is authorized. */
export const RECRUITMENT_KOMPIS_TRANSLATE_ACTIVATED = false;

export function emptyRecruitmentLocaleContent(): RecruitmentLocaleContent {
  return {
    programDisplayName: "",
    headline: "",
    intro: "",
    benefitsText: "",
    termsUrl: "",
    privacyUrl: "",
    status: "draft",
  };
}

export function extractLocaleContentFromDraft(input: {
  programDisplayName: string;
  headline: string;
  intro: string;
  benefitsText: string;
  termsUrl: string;
  privacyUrl: string;
  status: "draft" | "published" | "unpublished";
}): RecruitmentLocaleContent {
  return {
    programDisplayName: input.programDisplayName,
    headline: input.headline,
    intro: input.intro,
    benefitsText: input.benefitsText,
    termsUrl: input.termsUrl,
    privacyUrl: input.privacyUrl,
    status: input.status === "published" ? "published" : "draft",
  };
}

export function applyLocaleContentToDraft<T extends Record<string, unknown>>(
  draft: T,
  content: RecruitmentLocaleContent,
): T {
  return {
    ...draft,
    programDisplayName: content.programDisplayName,
    headline: content.headline,
    intro: content.intro,
    benefitsText: content.benefitsText,
    termsUrl: content.termsUrl,
    privacyUrl: content.privacyUrl,
    status: content.status,
  };
}
