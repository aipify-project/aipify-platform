import { NextResponse } from "next/server";
import { parseAcademyStudioCenter } from "@/lib/academy-studio";
import { resolveCallerCompanyOrganizationId } from "@/lib/certified-sales-partner/academy/studio-company-org";
import {
  syncStudioCourseToSellerCatalog,
  unpublishSellerCatalogCourse,
} from "@/lib/certified-sales-partner/academy/studio-catalog-sync";
import { resolveCompanyCourseProductBinding } from "@/lib/sales-partner-commercial-product/company-course-product-bind";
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
    const surface = body.surface ?? "platform";
    let boundCompanyProductKey: string | undefined;
    if (body.action === "publish_course" && (surface === "app" || surface === "partner" || asString(payload.issuer_kind) === "company")) {
      const studioCourseId = asString(payload.course_id);
      const productId = asString(payload.product_id);
      const resolved = await resolveCallerCompanyOrganizationId(supabase, user.id);
      if (!studioCourseId || !productId || !resolved) {
        return NextResponse.json({ error: "product_family_required" }, { status: 400 });
      }
      const binding = await resolveCompanyCourseProductBinding({
        supabase,
        organizationId: resolved,
        productId,
        studioCourseId,
      });
      if (!binding.ok) {
        return NextResponse.json({ error: binding.error }, { status: 409 });
      }
      boundCompanyProductKey = binding.productKey;
    }
    const { data, error } = await supabase.rpc("record_academy_studio_action", {
      p_action: body.action,
      p_payload: payload,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    let sellerCatalog:
      | { ok: true; course_key: string; csp_course_id: string }
      | { ok: true; unpublished: true; course_key: string }
      | { ok: false; error: string; rpc_unavailable?: boolean }
      | undefined;

    // After Studio publish, sync into csp_academy_courses (seller eligible catalog).
    // Soft-fails when Studio→CSP YES pack is not yet applied.
    if (body.action === "publish_course") {
      const studioCourseId = asString(payload.course_id);
      if (studioCourseId) {
        const requestedCompany = asString(payload.issuer_kind) === "company";
        // APP / partner company publishers: resolve org server-side (never invent Aipify issuer).
        const issuerKind =
          requestedCompany || surface === "partner" || surface === "app"
            ? "company"
            : "platform";
        let issuerOrganizationId = asString(payload.issuer_organization_id);
        if (issuerKind === "company") {
          const resolved = await resolveCallerCompanyOrganizationId(supabase, user.id);
          if (resolved) {
            // Prefer server membership; reject client org that does not match.
            if (issuerOrganizationId && issuerOrganizationId !== resolved) {
              return NextResponse.json(
                { error: "issuer_organization_mismatch" },
                { status: 403 },
              );
            }
            issuerOrganizationId = resolved;
          }
        }
        const sync = await syncStudioCourseToSellerCatalog(supabase, {
          studioCourseId,
          courseKey: asString(payload.course_key),
          productKey: boundCompanyProductKey ?? asString(payload.product_key),
          issuerKind,
          issuerOrganizationId,
          audience:
            asString(payload.audience) ??
            (issuerKind === "company" ? "company_sellers" : "aipify_sellers"),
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

    // Unpublish from seller catalog when Studio asks to hide a linked course_key.
    const unpublishKey = asString(payload.csp_course_key) ?? asString(payload.course_key);
    if (body.action === "update_course" && payload.published === false && unpublishKey) {
      const unpublish = await unpublishSellerCatalogCourse(supabase, unpublishKey);
      sellerCatalog = unpublish.ok
        ? { ok: true, unpublished: true, course_key: unpublishKey }
        : {
            ok: false,
            error: unpublish.error,
            rpc_unavailable: unpublish.rpcUnavailable === true,
          };
    }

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
