import { NextResponse } from "next/server";
import { parseAcademyStudioCenter } from "@/lib/academy-studio";
import {
  planCourseTranslation,
  type CourseTranslationScope,
} from "@/lib/academy-studio/course-translation";
import { loadAuthoritativeActiveLocales } from "@/lib/global-language-center/load-active-locales";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function asScope(value: unknown): CourseTranslationScope {
  return value === "chapter" || value === "questions" ? value : "course";
}

/**
 * Publisher course-translation planner.
 * Dry-run only. Paid provider calls stay closed. Never auto-publishes.
 * Learner Kompis does not receive exam answer keys from this path.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const surface = asString(body.surface) ?? "platform";
    const courseId = asString(body.course_id);
    if (!courseId) {
      return NextResponse.json({ error: "course_id_required" }, { status: 400, headers: NO_STORE });
    }

    const { data, error } = await supabase.rpc("get_academy_studio_center", { p_surface: surface });
    if (error) return NextResponse.json({ error: error.message }, { status: 400, headers: NO_STORE });
    const center = parseAcademyStudioCenter(data);
    if (!center.has_access) {
      return NextResponse.json({ error: "Forbidden", has_access: false }, { status: 403, headers: NO_STORE });
    }

    const course = (center.courses ?? []).find((row) => row.id === courseId);
    if (!course) {
      return NextResponse.json({ error: "course_not_found" }, { status: 404, headers: NO_STORE });
    }

    const loaded = await loadAuthoritativeActiveLocales(supabase);
    const targetLocales = Array.isArray(body.target_locales)
      ? body.target_locales.filter((row): row is string => typeof row === "string")
      : [];
    const plan = planCourseTranslation({
      course,
      targetLocales,
      localeOptions: loaded.options,
      scope: asScope(body.scope),
      chapterId: asString(body.chapter_id) ?? null,
      publishedLocales: [course.language],
    });

    return NextResponse.json(
      {
        ok: true,
        plan,
        persistence: "plan_only",
        auto_publish: false,
        paid_translation_allowed: false,
        exam_answer_keys_included: false,
        notification_delivery: false,
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "translation_plan_failed" }, { status: 500, headers: NO_STORE });
  }
}
