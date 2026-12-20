import { NextResponse } from "next/server";
import { isMissingAcademyRpcError } from "@/lib/aipify/academy/legacy-rpc";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const surface = new URL(request.url).searchParams.get("surface") ?? "platform";
    const listed = await supabase.rpc("list_academy_studio_participants", { p_surface: surface });
    if (listed.error) {
      const status = isMissingAcademyRpcError(listed.error.message) ? 503 : 400;
      return NextResponse.json(
        { error: status === 503 ? "participants_unavailable" : listed.error.message },
        { status },
      );
    }
    const payload = (listed.data ?? {}) as { participants?: unknown };
    return NextResponse.json({
      participants: Array.isArray(payload.participants) ? payload.participants : [],
    });
  } catch {
    return NextResponse.json({ error: "Failed to load participants" }, { status: 500 });
  }
}
