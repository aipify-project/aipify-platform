import { NextResponse } from "next/server";
import { parseAcademyStudioCenter } from "@/lib/academy-studio";
import { overlayAcademyStudioCourseCovers } from "@/lib/academy-studio/studio-cover-overlay";
import { isMissingAcademyRpcError } from "@/lib/aipify/academy/legacy-rpc";
import { createClient } from "@/lib/supabase/server";

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = (await request.json()) as Record<string, unknown>;
    const surface = asString(body.surface) ?? "platform";
    const action = asString(body.action) ?? "upsert";
    const courseId = asString(body.course_id);
    if (!courseId) return NextResponse.json({ error: "course_id required" }, { status: 400 });

    if (action === "delete") {
      const questionId = asString(body.question_id);
      if (!questionId) return NextResponse.json({ error: "question_id required" }, { status: 400 });
      const deleted = await supabase.rpc("delete_academy_studio_question", {
        p_question_id: questionId,
      });
      if (deleted.error) {
        const status = isMissingAcademyRpcError(deleted.error.message) ? 503 : 400;
        return NextResponse.json(
          { error: status === 503 ? "questions_unavailable" : deleted.error.message },
          { status },
        );
      }
      const row = (deleted.data ?? {}) as { ok?: boolean; error?: string };
      if (row.ok === false) {
        return NextResponse.json({ error: row.error ?? "question_unavailable" }, { status: 400 });
      }
    } else {
      const prompt = asString(body.prompt);
      const correct = asString(body.correct_answer);
      const options = Array.isArray(body.options) ? body.options : [];
      if (!prompt) return NextResponse.json({ error: "prompt required" }, { status: 400 });
      if (!correct) return NextResponse.json({ error: "correct_answer required" }, { status: 400 });
      const upserted = await supabase.rpc("upsert_academy_studio_question", {
        p_course_id: courseId,
        p_prompt: prompt,
        p_options: options,
        p_correct_answer: correct,
        p_question_id: asString(body.question_id) ?? null,
        p_question_blocks: body.question_blocks ?? null,
      });
      if (upserted.error) {
        const status = isMissingAcademyRpcError(upserted.error.message) ? 503 : 400;
        return NextResponse.json(
          { error: status === 503 ? "questions_unavailable" : upserted.error.message },
          { status },
        );
      }
      const row = (upserted.data ?? {}) as { ok?: boolean; error?: string };
      if (row.ok === false) {
        return NextResponse.json({ error: row.error ?? "question_unavailable" }, { status: 400 });
      }
    }

    const refresh = await supabase.rpc("get_academy_studio_center", { p_surface: surface });
    if (refresh.error) {
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({
      ok: true,
      center: await overlayAcademyStudioCourseCovers(parseAcademyStudioCenter(refresh.data)),
    });
  } catch {
    return NextResponse.json({ error: "Academy question action failed" }, { status: 500 });
  }
}
