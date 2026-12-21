import { NextResponse } from "next/server";
import { requireCspAcademyApiAccess } from "@/lib/certified-sales-partner/academy/api-access";
import { loadPublishedCoreCourse } from "@/lib/certified-sales-partner/academy/core-question-bank";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

/**
 * Records seller lesson progress against the linked Studio course in Core.
 * Until the adoption pack links Studio modules, the route fail-closes and the
 * current lesson UI may keep session progress locally.
 */
export async function POST(request: Request) {
  try {
    const gate = await requireCspAcademyApiAccess();
    if (!gate.ok) return gate.response;
    if (!gate.access.learner.trainingStatus) {
      return NextResponse.json({ error: "progress_unavailable" }, { status: 403 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      course_key?: unknown;
      product_key?: unknown;
      lesson_id?: unknown;
    };
    const courseKey = typeof body.course_key === "string" ? body.course_key.trim() : "";
    const productKey = typeof body.product_key === "string" ? body.product_key.trim() : "";
    const lessonId = typeof body.lesson_id === "string" ? body.lesson_id.trim() : "";
    if (!lessonId || (!courseKey && !productKey)) {
      return NextResponse.json({ error: "invalid_progress" }, { status: 400 });
    }

    const core = await loadPublishedCoreCourse({
      courseKey: courseKey || null,
      productKey: productKey || null,
    });
    if (!core) {
      return NextResponse.json({ error: "course_unavailable" }, { status: 404 });
    }

    const admin = createServiceRoleClient();
    const { data: studio } = await admin
      .from("academy_studio_courses")
      .select("id, csp_course_key, csp_product_key")
      .eq("csp_course_key", core.courseKey)
      .maybeSingle();
    if (!studio?.id) {
      return NextResponse.json({ error: "progress_unavailable" }, { status: 503 });
    }

    const { data: modules } = await admin
      .from("academy_studio_modules")
      .select("id, content")
      .eq("course_id", studio.id);
    const moduleRow = (modules ?? []).find((row) => {
      const content = row.content && typeof row.content === "object" ? (row.content as Record<string, unknown>) : {};
      return content.lesson_id === lessonId;
    });
    if (!moduleRow?.id) {
      return NextResponse.json({ error: "progress_unavailable" }, { status: 503 });
    }

    const enrolled = await gate.access.supabase.rpc("enroll_academy_studio_course", {
      p_course_id: studio.id,
    });
    if (enrolled.error) {
      return NextResponse.json({ error: "progress_unavailable" }, { status: 503 });
    }

    const recorded = await gate.access.supabase.rpc("record_academy_studio_lesson_progress", {
      p_course_id: studio.id,
      p_module_id: moduleRow.id,
    });
    if (recorded.error) {
      return NextResponse.json({ error: "progress_unavailable" }, { status: 503 });
    }
    const row = (recorded.data ?? {}) as { ok?: boolean; error?: string };
    if (row.error) {
      return NextResponse.json({ error: row.error }, { status: 400 });
    }
    return NextResponse.json(recorded.data ?? { ok: true });
  } catch {
    return NextResponse.json({ error: "progress_unavailable" }, { status: 503 });
  }
}
