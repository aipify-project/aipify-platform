import { NextResponse } from "next/server";
import { createPublicAnonSupabaseClient } from "@/lib/supabase/public-anon";
import { normalizeRecruitmentSlug } from "@/lib/sales-partner-commercial-product/public-recruitment-page";
import {
  parseSellerCommissionTermsDocument,
  toPublicSellerCommissionTerms,
} from "@/lib/sales-partner-commercial-product/seller-commission-terms";

/**
 * Public published seller/commission terms by recruitment slug.
 * Never returns drafts or private company documents.
 */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const slug = normalizeRecruitmentSlug(url.searchParams.get("slug") ?? "");
    const language = (url.searchParams.get("language") ?? "en").trim().toLowerCase() || "en";

    if (!slug) {
      return NextResponse.json({ ok: false, error: "invalid_slug" }, { status: 400 });
    }

    const supabase = createPublicAnonSupabaseClient();
    const { data, error } = await supabase.rpc(
      "get_public_sales_partner_seller_commission_terms",
      {
        p_slug: slug,
        p_language: language,
      },
    );

    if (error) {
      return NextResponse.json({
        ok: false,
        published: null,
        notice: "seller_commission_terms_public_core_pending",
      });
    }

    const published = toPublicSellerCommissionTerms(
      parseSellerCommissionTermsDocument(
        (data as { published?: unknown } | null)?.published ?? data,
      ),
    );

    return NextResponse.json({
      ok: Boolean(published),
      published,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "terms_load_failed";
    return NextResponse.json({ ok: false, error: message, published: null }, { status: 500 });
  }
}
