import { NextResponse } from "next/server";
import { getBusinessPackMarketplaceHome } from "@/lib/core/business-pack-marketplace-engine";
import { parseBusinessPackMarketplaceHome } from "@/lib/aipify/business-pack-marketplace-engine/parse";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const requestedRaw = (new URL(request.url).searchParams.get("locale") ?? "").trim();
    const locale = requestedRaw
      ? matchCustomerActiveLocale(requestedRaw)
      : matchCustomerActiveLocale(await getLocale());
    if (!locale) {
      return NextResponse.json({ error: "missing_locale_copy" }, { status: 400 });
    }
    const data = await getBusinessPackMarketplaceHome(supabase, locale);
    const parsed = parseBusinessPackMarketplaceHome(data);
    return NextResponse.json(parsed ?? { found: false });
  } catch {
    return NextResponse.json({ error: "Failed to load marketplace home" }, { status: 500 });
  }
}
