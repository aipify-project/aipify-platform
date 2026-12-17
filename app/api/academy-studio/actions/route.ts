import { NextResponse } from "next/server";
import { parseAcademyStudioCenter } from "@/lib/academy-studio";
import { syncStudioCourseToSellerCatalog } from "@/lib/certified-sales-partner/academy/studio-catalog-sync";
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

    const body = (await request.json()) as {
      action?: string;
      payload?: Record<string, unknown>;
      surface?: string;
    };
    if (!body.action) return NextResponse.json({ error: "action required" }, { status: 400 });

    const payload = body.payload ?? {};
    const { data, error } = await supabase.rpc("record_academy_studio_action", {
      p_action: body.action,
      p_payload: payload,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    let sellerCatalog:
      | { ok: true; course_key: string; csp_course_id: string }
      | { ok: false; error: string; rpc_unavailable?: boolean }
      | undefined;

    // After Studio publish, sync into csp_academy_courses (seller eligible catalog).
    // Soft-fails when Studio→CSP YES pack is not yet applied.
    if (body.action === "publish_course") {
      const studioCourseId = asString(payload.course_id);
      if (studioCourseId) {
        const issuerKind =
          asString(payload.issuer_kind) === "company" ? "company" : "platform";
        const sync = await syncStudioCourseToSellerCatalog(supabase, {
          studioCourseId,
          courseKey: asString(payload.course_key),
          productKey: asString(payload.product_key),
          issuerKind,
          issuerOrganizationId: asString(payload.issuer_organization_id),
          audience: asString(payload.audience),
          locale: asString(payload.locale) ?? "en",
          published: true,
        });
        sellerCatalog = sync.ok
          ? { ok: true, course_key: sync.courseKey, csp_course_id: sync.cspCourseId }
          : {
              ok: false,
              error: sync.error,
              rpc_unavailable: sync.rpcUnavailable === true,
            };
      }
    }

    const surface = body.surface ?? "platform";
    const refresh = await supabase.rpc("get_academy_studio_center", { p_surface: surface });
    if (!refresh.error) {
      return NextResponse.json({
        action: data,
        seller_catalog: sellerCatalog,
        center: parseAcademyStudioCenter(refresh.data),
      });
    }

    return NextResponse.json({ action: data, seller_catalog: sellerCatalog });
  } catch {
    return NextResponse.json({ error: "Academy action failed" }, { status: 500 });
  }
}
