import { NextResponse } from "next/server";
import { parseAcademyDashboard } from "@/lib/aipify/academy/parse";
import {
  emptyLearnerCatalog,
  mergeStudioLearnerCourses,
  sanitizeLearnerDashboard,
  type LearnerCourse,
} from "@/lib/aipify/academy/learner-catalog";
import { isAcademyStudioSeedTitle } from "@/lib/aipify/academy/legacy-seed";
import {
  isMissingAcademyRpcError,
  isNoTenantAcademyError,
} from "@/lib/aipify/academy/legacy-rpc";
import { createClient } from "@/lib/supabase/server";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function parseStudioLearnerCourses(raw: unknown): LearnerCourse[] {
  const payload = asRecord(raw);
  const rows = Array.isArray(payload.courses) ? payload.courses : Array.isArray(raw) ? raw : [];
  return rows
    .map((item) => asRecord(item))
    .filter((row) => typeof row.id === "string" && typeof row.title === "string")
    .filter((row) => !isAcademyStudioSeedTitle(String(row.title)))
    .map((row) => ({
      id: String(row.id),
      course_key: typeof row.course_key === "string" ? row.course_key : String(row.id),
      title: String(row.title),
      description: typeof row.description === "string" ? row.description : "",
      format_type: typeof row.format_type === "string" ? row.format_type : "self_paced",
      content_type: typeof row.content_type === "string" ? row.content_type : "course",
      duration_minutes: Number(row.estimated_duration_minutes ?? row.duration_minutes ?? 0),
      access_level: typeof row.audience === "string" ? row.audience : "customer",
      path_title: typeof row.category_title === "string" ? row.category_title : null,
      category_id: typeof row.category_id === "string" ? row.category_id : null,
      category_title: typeof row.category_title === "string" ? row.category_title : null,
      issuer_kind: row.issuer_kind === "company" ? "company" : "platform",
      issuer_name: typeof row.issuer_name === "string" ? row.issuer_name : null,
      certification_required: row.certification_required === true,
      source: "studio" as const,
      progress:
        row.progress && typeof row.progress === "object"
          ? {
              id: String((row.progress as Record<string, unknown>).id ?? row.id),
              course_id: String(row.id),
              course_title: String(row.title),
              status: String((row.progress as Record<string, unknown>).status ?? "not_started"),
              progress_pct: Number((row.progress as Record<string, unknown>).progress_pct ?? 0),
              completed_at:
                typeof (row.progress as Record<string, unknown>).completed_at === "string"
                  ? String((row.progress as Record<string, unknown>).completed_at)
                  : null,
              last_module_id:
                typeof (row.progress as Record<string, unknown>).last_module_id === "string"
                  ? String((row.progress as Record<string, unknown>).last_module_id)
                  : null,
              last_module_order:
                (row.progress as Record<string, unknown>).last_module_order == null
                  ? null
                  : Number((row.progress as Record<string, unknown>).last_module_order),
            }
          : undefined,
      modules: Array.isArray(row.modules)
        ? row.modules
            .map((item) => asRecord(item))
            .filter((item) => typeof item.id === "string" && typeof item.title === "string")
            .map((item) => ({
              id: String(item.id),
              title: String(item.title),
              module_order: Number(item.module_order ?? 0),
              module_type: typeof item.module_type === "string" ? item.module_type : "reading",
              content: asRecord(item.content),
              estimated_minutes: Number(item.estimated_minutes ?? 0),
            }))
        : [],
    }));
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const dashboard = await supabase.rpc("get_academy_dashboard");
    const legacyMissing = Boolean(dashboard.error && isMissingAcademyRpcError(dashboard.error.message));
    const noTenant = Boolean(dashboard.error && isNoTenantAcademyError(dashboard.error.message));
    if (dashboard.error && !legacyMissing && !noTenant) {
      return NextResponse.json({ error: dashboard.error.message }, { status: 400 });
    }

    let catalog = legacyMissing || noTenant
      ? emptyLearnerCatalog()
      : sanitizeLearnerDashboard(parseAcademyDashboard(dashboard.data));

    const studio = await supabase.rpc("list_academy_learner_studio_courses");
    const studioMissing = Boolean(studio.error && isMissingAcademyRpcError(studio.error.message));
    const studioNoTenant = Boolean(studio.error && isNoTenantAcademyError(studio.error.message));
    if (studio.error && !studioMissing && !studioNoTenant) {
      return NextResponse.json({ error: studio.error.message }, { status: 400 });
    }
    if (legacyMissing && studioMissing) {
      return NextResponse.json({ error: "Academy catalog unavailable" }, { status: 503 });
    }
    if (!studio.error && studio.data) {
      catalog = mergeStudioLearnerCourses(catalog, parseStudioLearnerCourses(studio.data));
    }

    return NextResponse.json(catalog);
  } catch {
    return NextResponse.json({ error: "Failed to load academy catalog" }, { status: 500 });
  }
}
