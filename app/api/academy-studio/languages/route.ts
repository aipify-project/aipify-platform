import { NextResponse } from "next/server";
import { loadAuthoritativeActiveLocales } from "@/lib/global-language-center/load-active-locales";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const loaded = await loadAuthoritativeActiveLocales(supabase);
    return NextResponse.json({
      languages: loaded.languageIds,
      locales: loaded.locales,
      source: loaded.dynamicCatalog ? "global_language_center" : "bootstrap_fallback",
      catalog_source: loaded.source,
      dynamic_catalog: loaded.dynamicCatalog,
    });
  } catch {
    return NextResponse.json({ error: "Failed to load languages" }, { status: 500 });
  }
}
