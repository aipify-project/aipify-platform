import { NextResponse } from "next/server";
import { requireCspAcademyApiAccess } from "@/lib/certified-sales-partner/academy/api-access";
import { loadPublishedCoreCourse } from "@/lib/certified-sales-partner/academy/core-question-bank";
import { isAcademyProductTab } from "@/lib/certified-sales-partner/academy/product-presentation";
import { lessonsFromStudioModules } from "@/lib/certified-sales-partner/academy/studio-seller-lessons";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

/**
 * Seller lessons from the linked Academy Studio course.
 * Until Core adoption links Studio modules, the route fail-closes and the
 * current issued lesson files remain the seller presentation source.
 */
export async function GET(request: Request) {
  try {
    const gate = await requireCspAcademyApiAccess();
    if (!gate.ok) return gate.response;
    if (!gate.access.learner.trainingStatus) {
      return NextResponse.json({ error: "lessons_unavailable" }, { status: 403 });
    }

    const url = new URL(request.url);
    const productKey = (url.searchParams.get("product_key") ?? "").trim();
    if (!isAcademyProductTab(productKey)) {
      return NextResponse.json({ error: "invalid_product" }, { status: 400 });
    }

    const core = await loadPublishedCoreCourse({ productKey });
    if (!core) {
      return NextResponse.json({ error: "course_unavailable" }, { status: 404 });
    }

    const admin = createServiceRoleClient();
    const { data: studio } = await admin
      .from("academy_studio_courses")
      .select("id, status, csp_course_key, csp_issuer_kind")
      .eq("csp_course_key", core.courseKey)
      .eq("status", "published")
      .maybeSingle();
    if (!studio?.id || studio.csp_issuer_kind === "company") {
      return NextResponse.json({ error: "lessons_unavailable" }, { status: 503 });
    }

    const { data: modules } = await admin
      .from("academy_studio_modules")
      .select("module_order, title, content")
      .eq("course_id", studio.id)
      .order("module_order", { ascending: true });
    const lessons = lessonsFromStudioModules({
      productId: productKey,
      modules: modules ?? [],
    });
    if (!lessons) {
      return NextResponse.json({ error: "lessons_unavailable" }, { status: 503 });
    }

    return NextResponse.json({
      ready: true,
      source: "core_studio",
      course_key: core.courseKey,
      product_key: productKey,
      lessons,
    });
  } catch {
    return NextResponse.json({ error: "lessons_unavailable" }, { status: 503 });
  }
}
