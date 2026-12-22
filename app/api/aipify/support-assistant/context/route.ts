import { NextResponse } from "next/server";
import { parseSupportAssistantContext } from "@/lib/app-portal/support-assistant";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";

type ContextBody = {
  question_asked?: string;
  article_id?: string;
  article_title?: string;
  related_module?: string;
  user_language?: string;
};

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });

    const body = (await request.json()) as ContextBody;
    const requestedLanguage = (body.user_language ?? "").trim();
    const locale =
      matchCustomerActiveLocale(requestedLanguage) ||
      matchCustomerActiveLocale(await getLocale());
    if (!locale) {
      return NextResponse.json({ error: "missing_locale_copy", error_code: "missing_locale_copy" }, { status: 400 });
    }

    const { data, error } = await supabase.rpc("prepare_app_portal_support_assistant_context", {
      p_question_asked: body.question_asked ?? "",
      p_article_id: body.article_id ?? null,
      p_article_title: body.article_title ?? null,
      p_related_module: body.related_module ?? null,
      p_user_language: locale,
      p_context_payload: {},
    });
    if (error) return NextResponse.json({ error: "read_failed", error_code: "read_failed" }, { status: 403 });
    return NextResponse.json(parseSupportAssistantContext(data));
  } catch {
    return NextResponse.json({ error: "read_failed", error_code: "read_failed" }, { status: 500 });
  }
}
