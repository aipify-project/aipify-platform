/**
 * Public legal policy helpers (Agent 4).
 * Copy lives in marketing dictionaries. Verified identity from COMPANY_CONFIG only.
 */

import { COMPANY_CONFIG } from "@/lib/company/company.config";
import { recordValues, getSection } from "@/lib/marketing/parse-marketing";
import type { MarketingDictionary } from "@/lib/marketing/get-marketing-context";

export const PUBLIC_LEGAL_ROUTES = {
  privacy: "/privacy",
  terms: "/terms",
  cookies: "/cookies",
  subscription: "/subscription-refund",
  dpa: "/dpa",
} as const;

export const PUBLIC_LEGAL_CANONICAL: Record<keyof typeof PUBLIC_LEGAL_ROUTES, string> = {
  privacy: "https://aipify.ai/privacy",
  terms: "https://aipify.ai/terms",
  cookies: "https://aipify.ai/cookies",
  subscription: "https://aipify.ai/subscription-refund",
  dpa: "https://aipify.ai/dpa",
};

export type PublicLegalDocumentId = keyof typeof PUBLIC_LEGAL_ROUTES;

export type PublicLegalSection = { title: string; body: string };

export type PublicLegalDocumentView = {
  id: PublicLegalDocumentId;
  href: string;
  canonical: string;
  title: string;
  updated: string;
  draftNotice: string;
  metaDescription: string;
  sections: PublicLegalSection[];
};

const MARKETING_KEYS: Record<PublicLegalDocumentId, string> = {
  privacy: "privacyPage",
  terms: "termsPage",
  cookies: "cookiesPage",
  subscription: "subscriptionPolicyPage",
  dpa: "dpaPage",
};

export function parsePublicLegalDocument(
  marketing: MarketingDictionary | Record<string, unknown>,
  id: PublicLegalDocumentId,
): PublicLegalDocumentView {
  const page = getSection<{
    title?: string;
    updated?: string;
    draftNotice?: string;
    metaDescription?: string;
    sections?: Record<string, PublicLegalSection>;
  }>(marketing, MARKETING_KEYS[id]);

  return {
    id,
    href: PUBLIC_LEGAL_ROUTES[id],
    canonical: PUBLIC_LEGAL_CANONICAL[id],
    title: page.title ?? id,
    updated: page.updated ?? "",
    draftNotice: page.draftNotice ?? "",
    metaDescription: page.metaDescription ?? page.updated ?? page.title ?? "",
    sections: recordValues(page.sections),
  };
}

export function publicLegalControllerFacts(): {
  legalCompanyName: string;
  brandName: string;
  country: string;
  city: string;
  registeredOfficeStreet: string;
  headquartersAddress: string;
  organizationNumber: string;
  organizationNumberDisplay: string;
  contactEmail: string;
  supportEmail: string;
  privacyEmail: string;
  website: string;
  brregVerifiedAt: string;
} {
  return {
    legalCompanyName: COMPANY_CONFIG.legalCompanyName,
    brandName: COMPANY_CONFIG.brandName,
    country: COMPANY_CONFIG.country,
    city: COMPANY_CONFIG.city,
    registeredOfficeStreet: COMPANY_CONFIG.registeredOfficeStreet,
    headquartersAddress: COMPANY_CONFIG.headquartersAddress,
    organizationNumber: COMPANY_CONFIG.organizationNumber,
    organizationNumberDisplay: COMPANY_CONFIG.organizationNumberDisplay,
    contactEmail: COMPANY_CONFIG.contactEmail,
    supportEmail: COMPANY_CONFIG.supportEmail,
    privacyEmail: COMPANY_CONFIG.privacyContactEmail,
    website: COMPANY_CONFIG.website,
    brregVerifiedAt: "2026-11-29",
  };
}
