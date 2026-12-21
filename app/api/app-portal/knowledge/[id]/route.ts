import { NextResponse } from "next/server";
import {
  markPublishedKnowledgeItemLocale,
  parseAppPublishedKnowledgeArticle,
} from "@/lib/app-portal/published-knowledge";
import { getPublishedAppKnowledgeArticleFromCore } from "@/lib/app-portal/published-knowledge/load";
import { isMissingPublishedKnowledgeContract } from "@/lib/app-portal/published-knowledge/rpc-error";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
    }

    const requestedRaw = (new URL(request.url).searchParams.get("locale") ?? "").trim();
    const locale = requestedRaw
      ? matchCustomerActiveLocale(requestedRaw)
      : matchCustomerActiveLocale(await getLocale());
    if (!locale) {
      return NextResponse.json({ error: "missing_locale_copy" }, { status: 400, headers: NO_STORE });
    }
    const { data, error } = await supabase.rpc("get_app_portal_published_knowledge_article", {
      p_article_ref: id,
      p_locale: locale,
    });
    if (!error) {
      const parsed = parseAppPublishedKnowledgeArticle(data);
      if (!parsed) {
        return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
      }
      return NextResponse.json(
        { found: true, article: markPublishedKnowledgeItemLocale(parsed, locale) },
        { headers: NO_STORE },
      );
    }

    const message = error.message ?? "";
    if (isMissingPublishedKnowledgeContract(message)) {
      const { data: appUser, error: userError } = await supabase
        .from("users")
        .select("id")
        .eq("auth_user_id", user.id)
        .maybeSingle();
      if (userError) {
        return NextResponse.json(
          { error: "read_failed", error_code: "read_failed" },
          { status: 503, headers: NO_STORE },
        );
      }
      if (!appUser) {
        return NextResponse.json(
          { error: "permission_denied", error_code: "permission_denied" },
          { status: 403, headers: NO_STORE },
        );
      }
      try {
        const article = await getPublishedAppKnowledgeArticleFromCore({
          articleRef: id,
          locale,
        });
        if (!article) {
          return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
        }
        return NextResponse.json(
          { found: true, article: markPublishedKnowledgeItemLocale(article, locale) },
          { headers: NO_STORE },
        );
      } catch {
        return NextResponse.json(
          { error: "read_failed", error_code: "read_failed" },
          { status: 503, headers: NO_STORE },
        );
      }
    }

    const permissionDenied = /knowledge_permission_denied|permission denied|unauthorized/i.test(message);
    const errorCode = permissionDenied ? "permission_denied" : "read_failed";
    return NextResponse.json(
      { error: errorCode, error_code: errorCode },
      { status: permissionDenied ? 403 : 503, headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "read_failed" }, { status: 500, headers: NO_STORE });
  }
}
