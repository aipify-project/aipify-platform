/**
 * SERVER-ONLY: attach canonical course-cover fields onto Studio center rows.
 * Studio currently has no cover column until the protected cover pack is applied.
 * Linked seller-catalog artwork_url is the existing learner card field.
 * Does not invent a local product image map.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AcademyStudioCenter } from "@/lib/academy-studio/types";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

type CoverRow = {
  id: string;
  cover_url: string | null;
  cover_alt: string | null;
  cover_caption: string | null;
  artwork_url: string | null;
};

function asText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export async function overlayAcademyStudioCourseCovers(
  center: AcademyStudioCenter,
): Promise<AcademyStudioCenter> {
  if (!center.has_access || !center.courses?.length) return center;
  let admin;
  try {
    admin = createServiceRoleClient();
  } catch {
    return center;
  }

  const ids = center.courses.map((course) => course.id);
  const withCover = await admin
    .from("academy_studio_courses")
    .select("id, cover_url, cover_alt, cover_caption, csp_course_id")
    .in("id", ids);

  const rows: CoverRow[] = [];
  if (!withCover.error && Array.isArray(withCover.data)) {
    const cspIds = withCover.data
      .map((row) => (typeof row.csp_course_id === "string" ? row.csp_course_id : null))
      .filter((id): id is string => Boolean(id));
    const artworkByCsp = new Map<string, string>();
    if (cspIds.length > 0) {
      const catalog = await admin.from("csp_academy_courses").select("id, artwork_url").in("id", cspIds);
      for (const row of catalog.data ?? []) {
        if (typeof row.id === "string") {
          const art = asText(row.artwork_url);
          if (art) artworkByCsp.set(row.id, art);
        }
      }
    }
    for (const row of withCover.data) {
      if (typeof row.id !== "string") continue;
      const cspId = typeof row.csp_course_id === "string" ? row.csp_course_id : null;
      rows.push({
        id: row.id,
        cover_url: asText(row.cover_url),
        cover_alt: asText(row.cover_alt),
        cover_caption: asText(row.cover_caption),
        artwork_url: cspId ? artworkByCsp.get(cspId) ?? null : null,
      });
    }
  } else {
    const linked = await admin.from("academy_studio_courses").select("id, csp_course_id").in("id", ids);
    const cspIds = (linked.data ?? [])
      .map((row) => (typeof row.csp_course_id === "string" ? row.csp_course_id : null))
      .filter((id): id is string => Boolean(id));
    const artworkByCsp = new Map<string, string>();
    if (cspIds.length > 0) {
      const catalog = await admin.from("csp_academy_courses").select("id, artwork_url").in("id", cspIds);
      for (const row of catalog.data ?? []) {
        if (typeof row.id === "string") {
          const art = asText(row.artwork_url);
          if (art) artworkByCsp.set(row.id, art);
        }
      }
    }
    for (const row of linked.data ?? []) {
      if (typeof row.id !== "string") continue;
      const cspId = typeof row.csp_course_id === "string" ? row.csp_course_id : null;
      rows.push({
        id: row.id,
        cover_url: null,
        cover_alt: null,
        cover_caption: null,
        artwork_url: cspId ? artworkByCsp.get(cspId) ?? null : null,
      });
    }
  }

  const byId = new Map(rows.map((row) => [row.id, row]));
  return {
    ...center,
    courses: center.courses.map((course) => {
      const cover = byId.get(course.id);
      const coverUrl = cover?.cover_url ?? cover?.artwork_url ?? null;
      return {
        ...course,
        cover_url: coverUrl,
        cover_alt: cover?.cover_alt ?? null,
        cover_caption: cover?.cover_caption ?? null,
      };
    }),
  };
}

export async function persistAcademyStudioCourseCover(input: {
  supabase: SupabaseClient;
  courseId: string;
  coverUrl: string | null;
  coverAlt: string;
  coverCaption: string;
}): Promise<
  | { ok: true }
  | { ok: false; error: string; pending?: boolean }
> {
  const { data, error } = await input.supabase.rpc("set_academy_studio_course_cover", {
    p_course_id: input.courseId,
    p_cover_url: input.coverUrl,
    p_cover_alt: input.coverAlt,
    p_cover_caption: input.coverCaption,
  });
  if (error) {
    const message = error.message.toLowerCase();
    if (
      message.includes("could not find the function") ||
      (message.includes("function") && message.includes("does not exist")) ||
      message.includes("pgrst202") ||
      message.includes("42883")
    ) {
      return { ok: false, error: "cover_storage_pending", pending: true };
    }
    return { ok: false, error: "cover_save_failed" };
  }
  const row = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  if (row.ok !== true) {
    return { ok: false, error: typeof row.error === "string" ? row.error : "cover_save_failed" };
  }
  return { ok: true };
}
