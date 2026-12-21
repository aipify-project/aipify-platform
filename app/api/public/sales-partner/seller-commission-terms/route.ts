import { NextResponse } from "next/server";
import { getLocale } from "@/lib/i18n/get-locale";
import { createPublicAnonSupabaseClient } from "@/lib/supabase/public-anon";
import { normalizeRecruitmentSlug } from "@/lib/sales-partner-commercial-product/public-recruitment-page";
import {
  parseSellerCommissionTermsDocument,
  resolveSellerCommissionTermsLocale,
  SELLER_COMMISSION_TERMS_CORE_RPCS,
  toPublicSellerCommissionTerms,
} from "@/lib/sales-partner-commercial-product/seller-commission-terms";

/**
 * Public published seller/commission terms by recruitment slug.
 * Never returns drafts or invents company conditions.
 */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const slug = normalizeRecruitmentSlug(url.searchParams.get("slug") ?? "");
    const language = resolveSellerCommissionTermsLocale(
      url.searchParams.get("language"),
      await getLocale(),
    );

    if (!slug) {
      return NextResponse.json({ ok: false, error: "invalid_slug" }, { status: 400 });
    }
    if (!language) {
      return NextResponse.json(
        { ok: false, error: "missing_locale_copy", published: null },
        { status: 400 },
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
      return NextResponse.json({
        ok: false,
        published: null,
        notice: "seller_commission_terms_public_core_pending",
      });
    }

    const payload = (data ?? {}) as Record<string, unknown>;
    if (payload.ok === false) {
      return NextResponse.json({
        ok: false,
        published: null,
        reason: payload.reason ?? "terms_missing",
      });
    }

    const published = toPublicSellerCommissionTerms(
      parseSellerCommissionTermsDocument({
        ...payload,
        status: "published",
      }),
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
