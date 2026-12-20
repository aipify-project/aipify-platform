import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loadKnowledgeLocaleRegistryOptions } from "@/lib/platform-knowledge-evolution/admin/glc-locales";
import {
  listKnowledgeActiveLocales,
  listKnowledgeTranslationTargetLocales,
} from "@/lib/platform-knowledge-evolution/admin/knowledge-locale-registry";
import { KNOWLEDGE_TRANSLATION_SOURCE_LOCALE } from "@/lib/platform-knowledge-translation/types";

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
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
    }
    const { data: isAdmin, error } = await supabase.rpc("is_platform_admin");
    if (error || !isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
    }

    const url = new URL(request.url);
    const source =
      (url.searchParams.get("source") || KNOWLEDGE_TRANSLATION_SOURCE_LOCALE).trim().toLowerCase() ||
      KNOWLEDGE_TRANSLATION_SOURCE_LOCALE;

    const registryOptions = await loadKnowledgeLocaleRegistryOptions(supabase);
    const active = listKnowledgeActiveLocales(registryOptions);
    const translationTargets = listKnowledgeTranslationTargetLocales(source, registryOptions);

    return NextResponse.json(
      {
        source_locale: source,
        active,
        translation_targets: translationTargets,
        contract: "GLOBAL_LANGUAGE_CENTER_SINGLE_SOURCE_OF_TRUTH",
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "locales_unavailable" }, { status: 500, headers: NO_STORE });
  }
}
