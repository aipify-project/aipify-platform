import { NextResponse } from "next/server";
import { loadAuthoritativeActiveLocales } from "@/lib/global-language-center/load-active-locales";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/** Authenticated active locale catalog from Global Language Center. */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });

    const loaded = await loadAuthoritativeActiveLocales(supabase);
    return NextResponse.json(
      {
        languages: loaded.languageIds,
        locales: loaded.locales,
        source: "global_language_center",
        catalog_source: loaded.source,
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "Failed to load languages" }, { status: 500, headers: NO_STORE });
  }
}
