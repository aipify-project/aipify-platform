import { NextResponse } from "next/server";
import { parseAcademyStudioCenter } from "@/lib/academy-studio";
import { overlayAcademyStudioCourseCovers } from "@/lib/academy-studio/studio-cover-overlay";
import { buildAcademyModuleContent } from "@/lib/academy-studio/module-content";
import { isMissingAcademyRpcError } from "@/lib/aipify/academy/legacy-rpc";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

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
      const moduleId = asString(body.module_id);
      if (!moduleId) return NextResponse.json({ error: "module_id required" }, { status: 400 });
      const deleted = await supabase.rpc("delete_academy_studio_module", { p_module_id: moduleId });
      if (deleted.error) {
        const status = isMissingAcademyRpcError(deleted.error.message) ? 503 : 400;
        return NextResponse.json(
          { error: status === 503 ? "chapters_unavailable" : deleted.error.message },
          { status },
        );
      }
      const row = (deleted.data ?? {}) as { ok?: boolean; error?: string };
      if (row.ok === false) {
        return NextResponse.json({ error: row.error ?? "module_unavailable" }, { status: 400 });
      }
    } else if (action === "reorder") {
      const moduleIds = Array.isArray(body.module_ids)
        ? body.module_ids.filter((id): id is string => typeof id === "string" && id.trim().length > 0)
        : [];
      const reordered = await supabase.rpc("reorder_academy_studio_modules", {
        p_course_id: courseId,
        p_module_ids: moduleIds,
      });
      if (reordered.error) {
        const status = isMissingAcademyRpcError(reordered.error.message) ? 503 : 400;
        return NextResponse.json(
          { error: status === 503 ? "chapters_unavailable" : reordered.error.message },
          { status },
        );
      }
      const row = (reordered.data ?? {}) as { ok?: boolean; error?: string };
      if (row.ok === false) {
        return NextResponse.json({ error: row.error ?? "module_unavailable" }, { status: 400 });
      }
    } else {
      const title = asString(body.title);
      if (!title) return NextResponse.json({ error: "title required" }, { status: 400 });
      const content = buildAcademyModuleContent({
        body: typeof body.body === "string" ? body.body : "",
        image_url: typeof body.image_url === "string" ? body.image_url : "",
        image_alt: typeof body.image_alt === "string" ? body.image_alt : "",
        image_caption: typeof body.image_caption === "string" ? body.image_caption : "",
        video_url: typeof body.video_url === "string" ? body.video_url : "",
        video_caption: typeof body.video_caption === "string" ? body.video_caption : "",
        transcript: typeof body.transcript === "string" ? body.transcript : "",
        links: Array.isArray(body.links) ? (body.links as Array<{ label: string; href: string }>) : [],
        files: Array.isArray(body.files) ? (body.files as Array<{ label: string; href: string }>) : [],
      });
      let mergedContent: Record<string, unknown> = { ...content };
      const moduleId = asString(body.module_id);
      if (moduleId) {
        const admin = createServiceRoleClient();
        const { data: existing } = await admin
          .from("academy_studio_modules")
          .select("content, course_id")
          .eq("id", moduleId)
          .eq("course_id", courseId)
          .maybeSingle();
        const previous =
          existing?.content && typeof existing.content === "object" && !Array.isArray(existing.content)
            ? (existing.content as Record<string, unknown>)
            : {};
        const { data: course } = await admin
          .from("academy_studio_courses")
          .select("language")
          .eq("id", courseId)
          .maybeSingle();
        const language = typeof course?.language === "string" && course.language ? course.language : "en";
        const previousBodies =
          previous.bodies && typeof previous.bodies === "object" && !Array.isArray(previous.bodies)
            ? (previous.bodies as Record<string, unknown>)
            : {};
        const previousTitles =
          previous.titles && typeof previous.titles === "object" && !Array.isArray(previous.titles)
            ? (previous.titles as Record<string, unknown>)
            : {};
        mergedContent = {
          ...previous,
          ...content,
          lesson_id: previous.lesson_id,
          titles: { ...previousTitles, [language]: title },
          bodies: { ...previousBodies, [language]: content.body },
          contains_planned_catalog_facts: previous.contains_planned_catalog_facts === true,
        };
      }
      const upserted = await supabase.rpc("upsert_academy_studio_module", {
        p_course_id: courseId,
        p_title: title,
        p_module_id: asString(body.module_id) ?? null,
        p_module_type: asString(body.module_type) ?? "reading",
        p_content: mergedContent,
        p_estimated_minutes: Number(body.estimated_minutes ?? 15),
        p_module_order: body.module_order == null ? null : Number(body.module_order),
      });
      if (upserted.error) {
        const status = isMissingAcademyRpcError(upserted.error.message) ? 503 : 400;
        return NextResponse.json(
          { error: status === 503 ? "chapters_unavailable" : upserted.error.message },
          { status },
        );
      }
      const row = (upserted.data ?? {}) as { ok?: boolean; error?: string };
      if (row.ok === false) {
        return NextResponse.json({ error: row.error ?? "module_unavailable" }, { status: 400 });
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
    return NextResponse.json({ error: "Academy chapter action failed" }, { status: 500 });
  }
}
