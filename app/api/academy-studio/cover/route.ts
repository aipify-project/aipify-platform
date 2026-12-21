import { NextResponse } from "next/server";
import { parseAcademyStudioCenter } from "@/lib/academy-studio";
import { persistAcademyStudioCourseCover } from "@/lib/academy-studio/studio-cover-overlay";
import { overlayAcademyStudioCourseCovers } from "@/lib/academy-studio/studio-cover-overlay";
import { callerCanWriteAcademyStudioCourse } from "@/lib/academy-studio/studio-media-access";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });

    const body = (await request.json()) as Record<string, unknown>;
    const surface = asString(body.surface) || "platform";
    const courseId = asString(body.course_id);
    const coverUrl = asString(body.cover_url) || null;
    const coverAlt = asString(body.cover_alt);
    const coverCaption = asString(body.cover_caption);
    if (!courseId) {
      return NextResponse.json({ error: "course_id_required" }, { status: 400, headers: NO_STORE });
    }
    if (!(await callerCanWriteAcademyStudioCourse(supabase, surface, courseId))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
    }
    if (coverUrl) {
      try {
        const parsed = new URL(coverUrl);
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
          return NextResponse.json({ error: "invalid_cover_url" }, { status: 400, headers: NO_STORE });
        }
      } catch {
        return NextResponse.json({ error: "invalid_cover_url" }, { status: 400, headers: NO_STORE });
      }
    }

    const persisted = await persistAcademyStudioCourseCover({
      supabase,
      courseId,
      coverUrl,
      coverAlt,
      coverCaption,
    });
    if (!persisted.ok) {
      return NextResponse.json(
        { error: persisted.error, pending: persisted.pending === true },
        { status: persisted.pending ? 503 : 400, headers: NO_STORE },
      );
    }

    const refresh = await supabase.rpc("get_academy_studio_center", { p_surface: surface });
    if (refresh.error) {
      return NextResponse.json({ ok: true }, { headers: NO_STORE });
    }
    const center = await overlayAcademyStudioCourseCovers(parseAcademyStudioCenter(refresh.data));
    const course = (center.courses ?? []).find((row) => row.id === courseId);
    if (!course || (coverUrl && course.cover_url !== coverUrl) || (!coverUrl && course.cover_url)) {
      return NextResponse.json({ error: "cover_readback_failed" }, { status: 409, headers: NO_STORE });
    }
    return NextResponse.json({ ok: true, center }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "cover_save_failed" }, { status: 500, headers: NO_STORE });
  }
}
