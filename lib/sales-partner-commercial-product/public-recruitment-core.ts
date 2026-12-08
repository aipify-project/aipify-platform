/**
 * Public recruitment Core read/apply helpers — Agent 2 contract.
 * Anon RPC must return published fields only; never drafts or private rows.
 */

import {
  normalizeRecruitmentSlug,
  resolvePublicRecruitmentPage,
  type PublicRecruitmentPageSnapshot,
  type PublicRecruitmentResolveResult,
} from "./public-recruitment-page";
import { sanitizePageStudioDesign } from "./page-studio-design";
import { resolveMerchantStagingGate } from "./staging-activation-gates";

const PUBLIC_RECRUITMENT_APPLY_COMPILE = false;
export const PUBLIC_RECRUITMENT_APPLY_ACTIVATED = resolveMerchantStagingGate(
  "PUBLIC_RECRUITMENT_APPLY_ACTIVATED",
  PUBLIC_RECRUITMENT_APPLY_COMPILE,
);

export const PUBLIC_RECRUITMENT_CORE_RPCS = {
  getPublishedLanding: "get_public_sales_partner_recruitment_landing",
  submitApplication: "submit_public_sales_partner_seller_application",
  sqlCandidate:
    "supabase/migrations/candidates/20261206160000_sales_partner_public_recruitment_read_apply_v1.sql",
  pageStudioDesignSqlCandidate:
    "supabase/migrations/candidates/20261208193000_sales_partner_public_recruitment_page_studio_design_v1.sql",
} as const;

type CorePagePayload = {
  ok?: boolean;
  published?: boolean;
  reason?: string;
  page?: {
    slug?: string;
    company_display_name?: string | null;
    program_display_name?: string | null;
    headline?: string | null;
    intro?: string | null;
    benefits_text?: string | null;
    support_contact?: string | null;
    terms_url?: string | null;
    privacy_url?: string | null;
    logo_path?: string | null;
    commission_summary?: string | null;
    design?: unknown;
  } | null;
};

export async function loadPublishedRecruitmentPageFromCore(
  rawSlug: string,
): Promise<PublicRecruitmentResolveResult> {
  const slug = normalizeRecruitmentSlug(rawSlug);
  if (!slug) return { ok: false, reason: "invalid_slug" };

  try {
    const { createPublicAnonSupabaseClient } = await import("@/lib/supabase/public-anon");
    const supabase = createPublicAnonSupabaseClient();
    const { data, error } = await supabase.rpc(
      PUBLIC_RECRUITMENT_CORE_RPCS.getPublishedLanding,
      { p_slug: slug },
    );
    if (error) {
      // RPC missing or denied — fail closed (no invented page).
      return { ok: false, reason: "not_found" };
    }
    const payload = data as CorePagePayload | null;
    if (!payload || payload.ok !== true || !payload.page) {
      const reason =
        payload?.reason === "invalid_slug"
          ? "invalid_slug"
          : payload?.reason === "unpublished"
            ? "unpublished"
            : "not_found";
      return { ok: false, reason };
    }

    const snapshot: Omit<PublicRecruitmentPageSnapshot, "slug" | "howItWorks"> = {
      companyDisplayName: String(payload.page.company_display_name ?? "").trim(),
      programDisplayName: String(payload.page.program_display_name ?? "").trim(),
      headline: String(payload.page.headline ?? "").trim(),
      intro: String(payload.page.intro ?? "").trim(),
      benefitsText: String(payload.page.benefits_text ?? "").trim(),
      supportContact: String(payload.page.support_contact ?? "").trim(),
      termsUrl:
        typeof payload.page.terms_url === "string" && payload.page.terms_url.trim()
          ? payload.page.terms_url.trim()
          : null,
      privacyUrl:
        typeof payload.page.privacy_url === "string" && payload.page.privacy_url.trim()
          ? payload.page.privacy_url.trim()
          : null,
      logoPath:
        typeof payload.page.logo_path === "string" && payload.page.logo_path.trim()
          ? payload.page.logo_path.trim()
          : null,
      commissionSummary:
        typeof payload.page.commission_summary === "string" &&
        payload.page.commission_summary.trim()
          ? payload.page.commission_summary.trim()
          : null,
      // Present after Page Studio design SQL YES; sanitize always; default when absent.
      design: sanitizePageStudioDesign(payload.page.design),
    };

    if (!snapshot.headline || !snapshot.intro) {
      return { ok: false, reason: "unpublished" };
    }

    return resolvePublicRecruitmentPage({
      slug,
      published: true,
      snapshot,
    });
  } catch {
    return { ok: false, reason: "not_found" };
  }
}
