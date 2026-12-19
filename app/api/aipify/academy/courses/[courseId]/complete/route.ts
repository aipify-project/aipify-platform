import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { parseAcademyActionResult } from "@/lib/aipify/academy/parse";
import { isMissingAcademyRpcError } from "@/lib/aipify/academy/legacy-rpc";

type RouteContext = { params: Promise<{ courseId: string }> };

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { courseId } = await context.params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const studio = await supabase.rpc("complete_academy_studio_course", { p_course_id: courseId });
    const studioMissing = Boolean(studio.error && isMissingAcademyRpcError(studio.error.message));
    if (studio.error && !studioMissing) {
      return NextResponse.json({ error: studio.error.message }, { status: 400 });
    }
    if (!studio.error) {
      const studioResult = parseAcademyActionResult(studio.data);
      if (studioResult.status) {
        return NextResponse.json(studioResult);
      }
      if (studioResult.error && studioResult.error !== "course_unavailable") {
        return NextResponse.json({ error: studioResult.error }, { status: 400 });
      }
    }

    const { data, error } = await supabase.rpc("complete_academy_course", { p_course_id: courseId });
    if (error) {
      const status = isMissingAcademyRpcError(error.message) ? 503 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }
    return NextResponse.json(parseAcademyActionResult(data));
  } catch {
    return NextResponse.json({ error: "Failed to complete course" }, { status: 500 });
  }
}
