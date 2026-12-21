import { NextResponse } from "next/server";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const params = Object.fromEntries(new URL(request.url).searchParams.entries());
    const requestedRaw = (params.language ?? "").trim();
    const language = requestedRaw
      ? matchCustomerActiveLocale(requestedRaw)
      : matchCustomerActiveLocale(await getLocale());
    if (!language) {
      return NextResponse.json({ error: "missing_locale_copy" }, { status: 400 });
    }

    const filters: Record<string, unknown> = { language };
    for (const key of ["query", "category_slug", "status", "visibility"]) {
      if (params[key]) filters[key] = params[key];
    }
    if (params.limit) filters.limit = Number(params.limit);

    const { data, error } = await supabase.rpc("search_organization_knowledge", { p_filters: filters });
    if (error) return NextResponse.json({ error: "read_failed" }, { status: 403 });
    return NextResponse.json({ results: data ?? [] });
  } catch {
    return NextResponse.json({ error: "read_failed" }, { status: 500 });
  }
}
