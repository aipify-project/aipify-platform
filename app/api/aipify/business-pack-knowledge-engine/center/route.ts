import { NextResponse } from "next/server";
import { getBusinessPackKnowledgeCenter } from "@/lib/core/business-pack-knowledge-engine";
import { parseBusinessPackKnowledgeCenter } from "@/lib/aipify/business-pack-knowledge-engine/parse";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });

    const url = new URL(request.url);
    const packKey = url.searchParams.get("packKey");
    if (!packKey) return NextResponse.json({ error: "pack_key_required", error_code: "pack_key_required" }, { status: 400 });

    const requestedRaw = (url.searchParams.get("locale") ?? "").trim();
    const locale = requestedRaw
      ? matchCustomerActiveLocale(requestedRaw)
      : matchCustomerActiveLocale(await getLocale());
    if (!locale) {
      return NextResponse.json({ error: "missing_locale_copy" }, { status: 400 });
    }

    const data = await getBusinessPackKnowledgeCenter(supabase, {
      packKey,
      locale,
      search: url.searchParams.get("search"),
      category: url.searchParams.get("category"),
      contextSurface: url.searchParams.get("context"),
    });
    const parsed = parseBusinessPackKnowledgeCenter(data);
    if (!parsed) return NextResponse.json({ found: false });
    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({ error: "read_failed", error_code: "read_failed" }, { status: 500 });
  }
}
