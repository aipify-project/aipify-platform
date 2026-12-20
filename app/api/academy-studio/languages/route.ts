import { NextResponse } from "next/server";
import { listAuthoritativeEnabledLocalesForFaq } from "@/lib/platform-kompis/locale-contract";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    return NextResponse.json({
      languages: [...listAuthoritativeEnabledLocalesForFaq()],
      source: "global_language_center",
    });
  } catch {
    return NextResponse.json({ error: "Failed to load languages" }, { status: 500 });
  }
}
