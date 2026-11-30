/**
 * Public recruitment page contract — fixed Aipify hero; content from published snapshot only.
 * Unpublished / unknown slug → safe response (no draft leak).
 */

export type PublicRecruitmentPageSnapshot = {
  slug: string;
  companyDisplayName: string;
  programDisplayName: string;
  headline: string;
  intro: string;
  benefitsText: string;
  supportContact: string;
  termsUrl: string | null;
  privacyUrl: string | null;
  logoPath: string | null;
  commissionSummary: string | null;
  howItWorks: readonly ["apply", "share", "earn"];
};

export type PublicRecruitmentResolveResult =
  | { ok: true; page: PublicRecruitmentPageSnapshot }
  | { ok: false; reason: "not_found" | "unpublished" | "invalid_slug" };

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function normalizeRecruitmentSlug(raw: string): string | null {
  const slug = raw.trim().toLowerCase();
  if (!slug || slug.length > 80 || !SLUG_RE.test(slug)) return null;
  return slug;
}

export function resolvePublicRecruitmentPage(input: {
  slug: string;
  published: boolean;
  snapshot: Omit<PublicRecruitmentPageSnapshot, "slug" | "howItWorks"> | null;
}): PublicRecruitmentResolveResult {
  const slug = normalizeRecruitmentSlug(input.slug);
  if (!slug) return { ok: false, reason: "invalid_slug" };
  if (!input.published || !input.snapshot) {
    return { ok: false, reason: input.snapshot ? "unpublished" : "not_found" };
  }
  return {
    ok: true,
    page: {
      slug,
      ...input.snapshot,
      howItWorks: ["apply", "share", "earn"] as const,
    },
  };
}

/** Fail-closed public registration until Core application writer is authorized. */
export const PUBLIC_RECRUITMENT_APPLY_ACTIVATED = false;
