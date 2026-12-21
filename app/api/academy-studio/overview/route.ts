import { NextResponse } from "next/server";
import { parseAcademyStudioCenter } from "@/lib/academy-studio";
import { overlayAcademyStudioCourseCovers } from "@/lib/academy-studio/studio-cover-overlay";
import { loadAuthoritativeActiveLocales } from "@/lib/global-language-center/load-active-locales";
import { listAuthoritativeEnabledLocalesForFaq } from "@/lib/platform-kompis/locale-contract";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const surface = new URL(request.url).searchParams.get("surface") ?? "platform";
    const { data, error } = await supabase.rpc("get_academy_studio_center", { p_surface: surface });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    const center = await overlayAcademyStudioCourseCovers(parseAcademyStudioCenter(data));
    if (!center.has_access) {
      return NextResponse.json({ error: "Forbidden", has_access: false }, { status: 403 });
    }
    const loaded = await loadAuthoritativeActiveLocales(supabase);
    return NextResponse.json({
      ...center,
      supported_languages: [...listAuthoritativeEnabledLocalesForFaq(loaded.options)],
      supported_language_options: loaded.locales,
      supported_language_source: loaded.source,
      supported_language_dynamic: loaded.dynamicCatalog,
    });
  } catch {
    return NextResponse.json({ error: "Failed to load Academy Studio" }, { status: 500 });
  }
}
