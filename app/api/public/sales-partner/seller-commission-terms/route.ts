import { NextResponse } from "next/server";
import { createPublicAnonSupabaseClient } from "@/lib/supabase/public-anon";
import { normalizeRecruitmentSlug } from "@/lib/sales-partner-commercial-product/public-recruitment-page";
import {
  normalizeTermsLocale,
  SELLER_COMMISSION_TERMS_CORE_RPCS,
  type SellerCommissionTermsPublicView,
} from "@/lib/sales-partner-commercial-product/seller-commission-terms";
import { sanitizeSellerCommissionTermsHtml } from "@/lib/sales-partner-commercial-product/seller-commission-terms-sanitize";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function mapPublic(raw: Record<string, unknown> | null | undefined): SellerCommissionTermsPublicView | null {
  if (!raw || typeof raw.version_id !== "string") return null;
  if (raw.status && raw.status !== "published") return null;
  return {
    organizationId: typeof raw.organization_id === "string" ? raw.organization_id : "",
    programId: typeof raw.program_id === "string" ? raw.program_id : "",
    companyDisplayName:
      typeof raw.company_display_name === "string" ? raw.company_display_name : "",
    companyLogoPath:
      typeof raw.company_logo_path === "string" ? raw.company_logo_path : null,
    versionId: raw.version_id,
    versionNumber: typeof raw.version_number === "number" ? raw.version_number : 0,
    locale: typeof raw.locale === "string" ? raw.locale : "en",
    title: typeof raw.title === "string" ? raw.title : "",
    bodyHtmlSanitized: sanitizeSellerCommissionTermsHtml(
      typeof raw.body_html_sanitized === "string" ? raw.body_html_sanitized : "",
    ),
    contentHash: typeof raw.content_hash === "string" ? raw.content_hash : "",
    publishedAt: typeof raw.published_at === "string" ? raw.published_at : "",
    effectiveAt: typeof raw.effective_at === "string" ? raw.effective_at : "",
  };
}

/**
 * Public published seller/commission terms by recruitment slug.
 * Never returns drafts or private company documents.
 */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const slug = normalizeRecruitmentSlug(url.searchParams.get("slug") ?? "");
    const language =
      normalizeTermsLocale(url.searchParams.get("language") ?? "en") ?? "en";

    if (!slug) {
      return NextResponse.json(
        { ok: false, error: "invalid_slug", published: null },
        { status: 400, headers: NO_STORE },
      );
    }

    const supabase = createPublicAnonSupabaseClient();
    const { data, error } = await supabase.rpc(
      SELLER_COMMISSION_TERMS_CORE_RPCS.getPublishedPublic,
      {
        p_slug: slug,
        p_locale: language,
      },
    );

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          published: null,
          notice: "seller_commission_terms_public_core_pending",
        },
        { headers: NO_STORE },
      );
    }

    const payload = (data ?? {}) as Record<string, unknown>;
    const published = mapPublic(
      payload.published && typeof payload.published === "object"
        ? (payload.published as Record<string, unknown>)
        : (payload as Record<string, unknown>),
    );

    return NextResponse.json(
      {
        ok: Boolean(published),
        published,
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "terms_load_failed";
    return NextResponse.json(
      { ok: false, error: message, published: null },
      { status: 500, headers: NO_STORE },
    );
  }
}
