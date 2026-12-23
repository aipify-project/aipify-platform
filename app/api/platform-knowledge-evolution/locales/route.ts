import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loadAuthoritativeActiveLocales } from "@/lib/global-language-center/load-active-locales";
import {
  listKnowledgeActiveLocales,
  listKnowledgeTranslationTargetLocales,
} from "@/lib/platform-knowledge-evolution/admin/knowledge-locale-registry";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Knowledge Center language options from Global Language Center.
 * New activated languages appear here without module redeploys.
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
    }
    const { data: isAdmin, error } = await supabase.rpc("is_platform_admin");
    if (error || !isAdmin) {
      return NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });
    }

    const url = new URL(request.url);
    const source = (url.searchParams.get("source") || "").trim().toLowerCase();

    const loaded = await loadAuthoritativeActiveLocales(supabase);
    const registryOptions = loaded.options;
    const active = listKnowledgeActiveLocales(registryOptions);
    const translationTargets = source
      ? listKnowledgeTranslationTargetLocales(source, registryOptions)
      : active;

    return NextResponse.json(
      {
        source_locale: source || null,
        active,
        translation_targets: translationTargets,
        catalog_source: loaded.source,
        dynamic_catalog: loaded.dynamicCatalog,
        contract: "GLOBAL_LANGUAGE_CENTER_SINGLE_SOURCE_OF_TRUTH",
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "locales_unavailable" }, { status: 500, headers: NO_STORE });
  }
}
