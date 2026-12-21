import { NextResponse } from "next/server";
import {
  markPublishedKnowledgeListLocale,
  parseAppPublishedKnowledgeList,
} from "@/lib/app-portal/published-knowledge";
import { listPublishedAppKnowledgeFromCore } from "@/lib/app-portal/published-knowledge/load";
import { isMissingPublishedKnowledgeContract } from "@/lib/app-portal/published-knowledge/rpc-error";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
    }

    const { searchParams } = new URL(request.url);
    const requestedRaw = (searchParams.get("locale") ?? "").trim();
    const locale = requestedRaw
      ? matchCustomerActiveLocale(requestedRaw)
      : matchCustomerActiveLocale(await getLocale());
    if (!locale) {
      return NextResponse.json({ error: "missing_locale_copy" }, { status: 400, headers: NO_STORE });
    }
    const { data, error } = await supabase.rpc("list_app_portal_published_knowledge", {
      p_locale: locale,
      p_category: searchParams.get("category") || null,
      p_search: searchParams.get("search") || null,
      p_limit: Number(searchParams.get("limit") ?? 20),
      p_offset: Number(searchParams.get("offset") ?? 0),
    });
    if (!error) {
      return NextResponse.json(
        markPublishedKnowledgeListLocale(parseAppPublishedKnowledgeList(data), locale),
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
        const list = await listPublishedAppKnowledgeFromCore({
          locale,
          category: searchParams.get("category"),
          search: searchParams.get("search"),
          limit: Number(searchParams.get("limit") ?? 20),
          offset: Number(searchParams.get("offset") ?? 0),
        });
        return NextResponse.json(markPublishedKnowledgeListLocale(list, locale), { headers: NO_STORE });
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
