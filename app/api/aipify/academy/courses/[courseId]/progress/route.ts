import { NextResponse } from "next/server";
import { isMissingAcademyRpcError } from "@/lib/aipify/academy/legacy-rpc";
import { createClient } from "@/lib/supabase/server";

type RouteContext = { params: Promise<{ courseId: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { courseId } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = (await request.json().catch(() => ({}))) as { module_id?: string };
    const moduleId = typeof body.module_id === "string" ? body.module_id.trim() : "";
    if (!moduleId) return NextResponse.json({ error: "module_id required" }, { status: 400 });

    const recorded = await supabase.rpc("record_academy_studio_lesson_progress", {
      p_course_id: courseId,
      p_module_id: moduleId,
    });
    if (recorded.error) {
      const status = isMissingAcademyRpcError(recorded.error.message) ? 503 : 400;
      return NextResponse.json(
        { error: status === 503 ? "progress_unavailable" : recorded.error.message },
        { status },
      );
    }
    const row = (recorded.data ?? {}) as { ok?: boolean; error?: string };
    if (row.error) {
      return NextResponse.json({ error: row.error }, { status: 400 });
    }
    return NextResponse.json(recorded.data ?? { ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to save lesson progress" }, { status: 500 });
  }
}
