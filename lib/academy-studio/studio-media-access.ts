import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseAcademyStudioCenter } from "@/lib/academy-studio/parse";

function courseIdsFromUnknown(raw: unknown): string[] {
  const row = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const courses = Array.isArray(row.courses) ? row.courses : [];
  return courses
    .map((item) => (item && typeof item === "object" ? (item as Record<string, unknown>).id : null))
    .filter((id): id is string => typeof id === "string" && id.length > 0);
}

export async function callerCanWriteAcademyStudioCourse(
  supabase: SupabaseClient,
  surface: string,
  courseId: string,
): Promise<boolean> {
  const { data, error } = await supabase.rpc("get_academy_studio_center", { p_surface: surface });
  if (error) return false;
  const center = parseAcademyStudioCenter(data);
  if (!center.has_access) return false;
  return (center.courses ?? []).some((course) => course.id === courseId);
}

export async function callerCanReadAcademyStudioCourse(
  supabase: SupabaseClient,
  courseId: string,
): Promise<boolean> {
  for (const surface of ["platform", "app", "partner"] as const) {
    if (await callerCanWriteAcademyStudioCourse(supabase, surface, courseId)) return true;
  }
  const studio = await supabase.rpc("list_academy_learner_studio_courses");
  if (!studio.error && courseIdsFromUnknown(studio.data).includes(courseId)) return true;
  const dashboard = await supabase.rpc("get_academy_dashboard");
  if (!dashboard.error && courseIdsFromUnknown(dashboard.data).includes(courseId)) return true;
  return false;
}
