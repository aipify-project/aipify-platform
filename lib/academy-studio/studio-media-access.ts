import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseAcademyStudioCenter } from "@/lib/academy-studio/parse";
import { CSP_LIST_ELIGIBLE_ACADEMY_COURSES_RPC } from "@/lib/certified-sales-partner/academy/eligible-academy-catalog";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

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
  return callerCanReadLinkedSellerCatalogCover(supabase, courseId);
}

async function callerCanReadLinkedSellerCatalogCover(
  supabase: SupabaseClient,
  courseId: string,
): Promise<boolean> {
  const catalog = await supabase.rpc(CSP_LIST_ELIGIBLE_ACADEMY_COURSES_RPC, { p_locale: "en" });
  if (catalog.error || catalog.data == null) return false;
  const root = catalog.data && typeof catalog.data === "object" ? (catalog.data as Record<string, unknown>) : {};
  const rows = Array.isArray(root.courses) ? root.courses : Array.isArray(catalog.data) ? catalog.data : [];
  const keys = new Set(
    rows
      .map((item) => (item && typeof item === "object" ? (item as Record<string, unknown>).course_key : null))
      .filter((key): key is string => typeof key === "string" && key.trim().length > 0),
  );
  if (keys.size === 0) return false;
  try {
    const admin = createServiceRoleClient();
    const { data } = await admin
      .from("academy_studio_courses")
      .select("id, csp_course_key, csp_course_id")
      .eq("id", courseId)
      .maybeSingle();
    if (!data) return false;
    if (typeof data.csp_course_key === "string" && keys.has(data.csp_course_key)) return true;
    if (typeof data.csp_course_id !== "string") return false;
    const linked = await admin
      .from("csp_academy_courses")
      .select("course_key")
      .eq("id", data.csp_course_id)
      .maybeSingle();
    return typeof linked.data?.course_key === "string" && keys.has(linked.data.course_key);
  } catch {
    return false;
  }
}
