/**
 * Aipify-hosted recruitment landing for tenant_commercial programs.
 * Content fields plus Page Studio design (templates/colors) persisted via
 * locale_versions `_studio` — no arbitrary customer CSS/JS.
 * Preserves compatibility with sales_partner_program_branding rows.
 */

import { resolveMerchantStagingGate } from "./staging-activation-gates";

export type RecruitmentLandingDraft = {
  companyDisplayName: string;
  programDisplayName: string;
  headline: string;
  intro: string;
  benefitsText: string;
  supportContact: string;
  destinationWebsiteUrl: string;
  termsUrl: string;
  privacyUrl: string;
  logoPath: string | null;
  /** Public slug candidate — Core assigns final unique slug on publish. */
  slugCandidate: string;
  status: "draft" | "published" | "unpublished";
  publicPath: string | null;
};

export type RecruitmentLandingValidation =
  | { ok: true; value: RecruitmentLandingDraft }
  | { ok: false; issues: string[] };

export function defaultRecruitmentLandingDraft(
  orgName?: string | null,
): RecruitmentLandingDraft {
  const company = (orgName ?? "").trim();
  return {
    companyDisplayName: company,
    programDisplayName: company ? `${company} seller program` : "",
    headline: "",
    intro: "",
    benefitsText: "",
    supportContact: "",
    destinationWebsiteUrl: "",
    termsUrl: "",
    privacyUrl: "",
    logoPath: null,
    slugCandidate: "",
    status: "draft",
    publicPath: null,
  };
}

function isHttpsUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "https:";
  } catch {
    return false;
  }
}

export function validateRecruitmentLandingDraft(
  input: Partial<RecruitmentLandingDraft>,
): RecruitmentLandingValidation {
  const issues: string[] = [];
  const companyDisplayName = (input.companyDisplayName ?? "").trim();
  const programDisplayName = (input.programDisplayName ?? "").trim();
  const headline = (input.headline ?? "").trim();
  const intro = (input.intro ?? "").trim();
  const benefitsText = (input.benefitsText ?? "").trim();
  const supportContact = (input.supportContact ?? "").trim();
  const destinationWebsiteUrl = (input.destinationWebsiteUrl ?? "").trim();
  const termsUrl = (input.termsUrl ?? "").trim();
  const privacyUrl = (input.privacyUrl ?? "").trim();
  const slugCandidate = (input.slugCandidate ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  if (!companyDisplayName) issues.push("company_name_required");
  if (!programDisplayName) issues.push("program_name_required");
  if (!headline) issues.push("headline_required");
  if (!intro) issues.push("intro_required");
  if (destinationWebsiteUrl && !isHttpsUrl(destinationWebsiteUrl)) {
    issues.push("invalid_https_url");
  }
  if (termsUrl && !isHttpsUrl(termsUrl)) issues.push("invalid_https_url");
  if (privacyUrl && !isHttpsUrl(privacyUrl)) issues.push("invalid_https_url");
  if (headline.length > 120) issues.push("headline_too_long");
  if (intro.length > 800) issues.push("intro_too_long");
  if (benefitsText.length > 1200) issues.push("benefits_too_long");

  if (issues.length) return { ok: false, issues };

  return {
    ok: true,
    value: {
      companyDisplayName,
      programDisplayName,
      headline,
      intro,
      benefitsText,
      supportContact,
      destinationWebsiteUrl,
      termsUrl,
      privacyUrl,
      logoPath: typeof input.logoPath === "string" ? input.logoPath : null,
      slugCandidate,
      status: input.status === "published" ? "published" : "draft",
      publicPath: typeof input.publicPath === "string" ? input.publicPath : null,
    },
  };
}

/** Compile-time fail-closed; Staging may enable only after Y4/Y5 + AIPIFY_CORE_ENV=staging. */
const RECRUITMENT_LANDING_WRITES_COMPILE = false;
const RECRUITMENT_LANDING_PUBLISH_COMPILE = false;

export const RECRUITMENT_LANDING_WRITES_ACTIVATED = resolveMerchantStagingGate(
  "RECRUITMENT_LANDING_WRITES_ACTIVATED",
  RECRUITMENT_LANDING_WRITES_COMPILE,
);
export const RECRUITMENT_LANDING_PUBLISH_ACTIVATED = resolveMerchantStagingGate(
  "RECRUITMENT_LANDING_PUBLISH_ACTIVATED",
  RECRUITMENT_LANDING_PUBLISH_COMPILE,
);
