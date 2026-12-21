import { NextResponse } from "next/server";
import { getPartnerMaterials } from "@/lib/core/partner-materials";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { parsePartnerMaterialsOverview } from "@/lib/partner-materials";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const url = new URL(request.url);
    const requestedLanguage = url.searchParams.get("language")?.trim() ?? "";
    const language = requestedLanguage ? matchCustomerActiveLocale(requestedLanguage) : undefined;
    if (requestedLanguage && !language) {
      return NextResponse.json({ error: "missing_locale_copy" }, { status: 400 });
    }
    const data = await getPartnerMaterials(supabase, {
      category: url.searchParams.get("category") ?? undefined,
      language: language ?? undefined,
      format: url.searchParams.get("format") ?? undefined,
      industry: url.searchParams.get("industry") ?? undefined,
      business_pack: url.searchParams.get("business_pack") ?? undefined,
      version: url.searchParams.get("version") ?? undefined,
      search: url.searchParams.get("search") ?? undefined,
    });

    const parsed = parsePartnerMaterialsOverview(data);
    if (!parsed) return NextResponse.json({ has_access: false });
    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({ error: "partner_materials_failed" }, { status: 500 });
  }
}
