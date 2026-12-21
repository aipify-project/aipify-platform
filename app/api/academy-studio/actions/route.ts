import { NextResponse } from "next/server";
import { parseAcademyStudioCenter } from "@/lib/academy-studio";
import { overlayAcademyStudioCourseCovers } from "@/lib/academy-studio/studio-cover-overlay";

async function studioCenterFromRpc(data: unknown) {
  return overlayAcademyStudioCourseCovers(parseAcademyStudioCenter(data));
}
import { isMissingAcademyRpcError } from "@/lib/aipify/academy/legacy-rpc";
import { resolveCallerCompanyOrganizationId } from "@/lib/certified-sales-partner/academy/studio-company-org";
import {
  syncStudioCourseToSellerCatalog,
  unpublishSellerCatalogCourse,
} from "@/lib/certified-sales-partner/academy/studio-catalog-sync";
import { notifyAcademyCoursePublished } from "@/lib/certified-sales-partner/academy/publish-notification";
import {
  listPublishedCompanyCourseProductFamilies,
  resolveCompanyCourseProductBinding,
} from "@/lib/sales-partner-commercial-product/company-course-product-bind";
import { loadAuthoritativeActiveLocales } from "@/lib/global-language-center/load-active-locales";
import { assertLocaleAllowedForFaq } from "@/lib/platform-kompis/locale-contract";
import { createClient } from "@/lib/supabase/server";
import { validateAcademyExamRules } from "@/lib/academy-studio/exam-rules";

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

async function assignStudioCourseCategory(
  supabase: Awaited<ReturnType<typeof createClient>>,
  courseId: string,
  categoryId: string,
) {
  const assigned = await supabase.rpc("assign_academy_studio_course_category", {
    p_course_id: courseId,
    p_category_id: categoryId,
  });
  if (assigned.error) {
    if (isMissingAcademyRpcError(assigned.error.message)) {
      return NextResponse.json({ error: "categories_unavailable" }, { status: 503 });
    }
    return NextResponse.json({ error: assigned.error.message }, { status: 400 });
  }
  const row = (assigned.data ?? {}) as { ok?: boolean; error?: string };
  if (row.ok === false) {
    return NextResponse.json({ error: row.error ?? "category_unavailable" }, { status: 400 });
  }
  return null;
}

async function persistStudioCourseProduct(
  supabase: Awaited<ReturnType<typeof createClient>>,
  courseId: string,
  productKey: string,
  options?: { allowMissingOnCreate?: boolean },
) {
  const saved = await supabase.rpc("set_academy_studio_course_product", {
    p_course_id: courseId,
    p_product_key: productKey,
  });
  if (saved.error) {
    if (isMissingAcademyRpcError(saved.error.message)) {
      if (options?.allowMissingOnCreate) return null;
      return NextResponse.json({ error: "product_storage_pending" }, { status: 503 });
    }
    return NextResponse.json({ error: saved.error.message }, { status: 400 });
  }
  const row = (saved.data ?? {}) as { ok?: boolean; error?: string };
  if (row.ok === false) {
    return NextResponse.json({ error: row.error ?? "product_family_required" }, { status: 400 });
  }
  return null;
}

async function resolveStudioProductKey(input: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  company: boolean;
  productId?: string;
  productKey?: string;
}): Promise<string | undefined> {
  if (input.company) {
    const productId = input.productId;
    if (!productId) return undefined;
    const families = await listPublishedCompanyCourseProductFamilies(input.supabase);
    return families.find((row) => row.productId === productId)?.academyKey;
  }
  return input.productKey ?? input.productId;
}

async function persistStudioExamRules(
  supabase: Awaited<ReturnType<typeof createClient>>,
  courseId: string,
  questionCount: number,
  passMark: number,
  options?: { allowMissingOnCreate?: boolean },
) {
  const saved = await supabase.rpc("set_academy_studio_exam_rules", {
    p_course_id: courseId,
    p_exam_question_count: questionCount,
    p_passing_threshold: passMark,
  });
  if (saved.error) {
    if (isMissingAcademyRpcError(saved.error.message)) {
      if (options?.allowMissingOnCreate && passMark >= 1) return null;
      return NextResponse.json({ error: "exam_rules_storage_pending" }, { status: 503 });
    }
    return NextResponse.json({ error: saved.error.message }, { status: 400 });
  }
  const row = (saved.data ?? {}) as { ok?: boolean; error?: string };
  if (row.ok === false) {
    return NextResponse.json({ error: row.error ?? "exam_rules_invalid" }, { status: 400 });
  }
  return null;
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
    if (body.action === "generate_quiz") {
      return NextResponse.json({ error: "quiz_generation_unavailable" }, { status: 409 });
    }

    const payload = body.payload ?? {};
    const surface = body.surface ?? "platform";
    const requestedLanguage = asString(payload.language) ?? asString(payload.locale);
    if (
      (body.action === "create_course" || body.action === "update_course") &&
      requestedLanguage
    ) {
      const loaded = await loadAuthoritativeActiveLocales(supabase);
      if (!assertLocaleAllowedForFaq(requestedLanguage, loaded.options)) {
        return NextResponse.json({ error: "language_unavailable" }, { status: 400 });
      }
    }
    let boundCompanyProductKey: string | undefined;
    const certificationRequired = payload.certification_required === true;
    if (body.action === "create_course" || body.action === "update_course") {
      const hasExamRules =
        payload.exam_question_count != null || payload.passing_threshold != null;
      if (hasExamRules || body.action === "create_course") {
        const rules = validateAcademyExamRules({
          questionCount: payload.exam_question_count,
          passMark: payload.passing_threshold,
        });
        if (!rules.ok) {
          return NextResponse.json({ error: rules.error }, { status: 400 });
        }
      }
    }
    const generalLearning = payload.certification_required === false || payload.learning_kind === "general";
    if (body.action === "create_course") {
      const companyCreate =
        surface === "app" || surface === "partner" || asString(payload.issuer_kind) === "company";
      if (companyCreate) {
        const organizationId = await resolveCallerCompanyOrganizationId(supabase, user.id);
        const productId = asString(payload.product_id);
        const audience = asString(payload.audience);
        const needsProduct =
          certificationRequired ||
          audience === "growth_partners" ||
          audience === "both" ||
          audience === "company_sellers";
        if (!organizationId) {
          return NextResponse.json({ error: "company_unavailable" }, { status: 403 });
        }
        if (needsProduct && !productId) {
          return NextResponse.json({ error: "product_family_required" }, { status: 400 });
        }
        if (productId) {
          const families = await listPublishedCompanyCourseProductFamilies(supabase);
          if (!families.some((row) => row.productId === productId)) {
            return NextResponse.json({ error: "product_family_required" }, { status: 400 });
          }
        }
      } else {
        const productKey = asString(payload.product_key) ?? asString(payload.product_id);
        if (!productKey) {
          return NextResponse.json({ error: "product_family_required" }, { status: 400 });
        }
        try {
          const { createServiceRoleClient } = await import("@/lib/supabase/service-role");
          const admin = createServiceRoleClient();
          const { data: product } = await admin
            .from("csp_sales_products")
            .select("id, product_key")
            .eq("product_key", productKey)
            .maybeSingle();
          if (!product?.id) {
            return NextResponse.json({ error: "product_family_required" }, { status: 400 });
          }
        } catch {
          return NextResponse.json({ error: "product_family_required" }, { status: 400 });
        }
      }
    }
    if (
      body.action === "publish_course" &&
      (surface === "app" || surface === "partner" || asString(payload.issuer_kind) === "company") &&
      !generalLearning
    ) {
      const studioCourseId = asString(payload.course_id);
      const productId = asString(payload.product_id);
      const resolved = await resolveCallerCompanyOrganizationId(
        supabase,
        user.id,
        asString(payload.issuer_organization_id),
      );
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
    if (body.action === "publish_course" && generalLearning && certificationRequired) {
      return NextResponse.json({ error: "product_family_required" }, { status: 400 });
    }
    if (
      body.action === "publish_course" &&
      surface !== "app" &&
      surface !== "partner" &&
      asString(payload.issuer_kind) !== "company" &&
      !generalLearning
    ) {
      const productKey = asString(payload.product_key) ?? asString(payload.product_id);
      if (!productKey) {
        return NextResponse.json({ error: "product_family_required" }, { status: 400 });
      }
    }
    if (body.action === "unpublish_course" || body.action === "archive_course") {
      const studioCourseId = asString(payload.course_id);
      if (!studioCourseId) return NextResponse.json({ error: "course_id required" }, { status: 400 });
      const rpcName =
        body.action === "archive_course"
          ? "archive_academy_studio_course"
          : "unpublish_academy_studio_course";
      const unpublished = await supabase.rpc(rpcName, {
        p_course_id: studioCourseId,
      });
      if (unpublished.error) {
        if (isMissingAcademyRpcError(unpublished.error.message)) {
          return NextResponse.json({ error: "unpublish_unavailable" }, { status: 503 });
        }
        return NextResponse.json({ error: unpublished.error.message }, { status: 400 });
      }
      const refreshUnpublish = await supabase.rpc("get_academy_studio_center", { p_surface: surface });
      return NextResponse.json({
        action: unpublished.data,
        center: refreshUnpublish.error ? undefined : await studioCenterFromRpc(refreshUnpublish.data),
      });
    }
    if (body.action === "publish_course") {
      const studioCourseId = asString(payload.course_id);
      if (studioCourseId) {
        const refreshPublish = await supabase.rpc("get_academy_studio_center", { p_surface: surface });
        if (!refreshPublish.error) {
          const center = await studioCenterFromRpc(refreshPublish.data);
          const course = (center.courses ?? []).find((row) => row.id === studioCourseId);
          if (
            course &&
            typeof course.exam_question_count === "number" &&
            course.exam_question_count > 0 &&
            course.questions.length < course.exam_question_count
          ) {
            return NextResponse.json({ error: "bank_too_small" }, { status: 400 });
          }
        }
      }
    }
    const { data, error } = await supabase.rpc("record_academy_studio_action", {
      p_action: body.action,
      p_payload: payload,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    if (body.action === "create_course") {
      const created = (data ?? {}) as { course?: { id?: string } };
      const createdId = asString(created.course?.id);
      const categoryId = asString(payload.category_id);
      if (createdId && categoryId) {
        const assigned = await assignStudioCourseCategory(supabase, createdId, categoryId);
        if (assigned) return assigned;
      }
      const rules = validateAcademyExamRules({
        questionCount: payload.exam_question_count,
        passMark: payload.passing_threshold,
      });
      if (createdId && rules.ok) {
        const persisted = await persistStudioExamRules(
          supabase,
          createdId,
          rules.rules.questionCount,
          rules.rules.passMark,
          { allowMissingOnCreate: true },
        );
        if (persisted) return persisted;
      }
      if (createdId && !generalLearning) {
        const companyCreate =
          surface === "app" || surface === "partner" || asString(payload.issuer_kind) === "company";
        const productKey = await resolveStudioProductKey({
          supabase,
          company: companyCreate,
          productId: asString(payload.product_id),
          productKey: asString(payload.product_key),
        });
        if (!productKey) {
          return NextResponse.json({ error: "product_family_required" }, { status: 400 });
        }
        const persistedProduct = await persistStudioCourseProduct(supabase, createdId, productKey, {
          allowMissingOnCreate: true,
        });
        if (persistedProduct) return persistedProduct;
      }
    }

    if (body.action === "update_course") {
      const studioCourseId = asString(payload.course_id);
      const categoryId = asString(payload.category_id);
      if (studioCourseId && categoryId) {
        const assigned = await assignStudioCourseCategory(supabase, studioCourseId, categoryId);
        if (assigned) return assigned;
      }
      if (
        studioCourseId &&
        (payload.exam_question_count != null || payload.passing_threshold != null)
      ) {
        const rules = validateAcademyExamRules({
          questionCount: payload.exam_question_count,
          passMark: payload.passing_threshold,
        });
        if (!rules.ok) {
          return NextResponse.json({ error: rules.error }, { status: 400 });
        }
        const persisted = await persistStudioExamRules(
          supabase,
          studioCourseId,
          rules.rules.questionCount,
          rules.rules.passMark,
        );
        if (persisted) return persisted;
      }
      if (studioCourseId && (payload.product_id != null || payload.product_key != null)) {
        const companyUpdate =
          surface === "app" || surface === "partner" || asString(payload.issuer_kind) === "company";
        const productKey = await resolveStudioProductKey({
          supabase,
          company: companyUpdate,
          productId: asString(payload.product_id),
          productKey: asString(payload.product_key),
        });
        if (!productKey) {
          return NextResponse.json({ error: "product_family_required" }, { status: 400 });
        }
        const persistedProduct = await persistStudioCourseProduct(supabase, studioCourseId, productKey);
        if (persistedProduct) return persistedProduct;
      }
    }

    let sellerCatalog:
      | { ok: true; course_key: string; csp_course_id: string }
      | { ok: true; unpublished: true; course_key: string }
      | { ok: false; error: string; rpc_unavailable?: boolean }
      | undefined;

    // After Studio publish, sync into csp_academy_courses (seller eligible catalog).
    // Soft-fails when Studio→CSP YES pack is not yet applied.
    let publishNotice:
      | { ok: true; recipientCount?: number }
      | { ok: false; pending: boolean }
      | undefined;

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
          const resolved = await resolveCallerCompanyOrganizationId(
            supabase,
            user.id,
            issuerOrganizationId,
          );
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
        const requestedAudience = asString(payload.audience);
        const sellerAudience =
          requestedAudience === "aipify_sellers" ||
          requestedAudience === "company_sellers" ||
          requestedAudience === "growth_partners" ||
          requestedAudience === "both" ||
          certificationRequired ||
          Boolean(boundCompanyProductKey);
        if (sellerAudience) {
          const syncAudience =
            requestedAudience === "both"
              ? "both"
              : issuerKind === "company"
                ? "company_sellers"
                : "aipify_sellers";
          const sync = await syncStudioCourseToSellerCatalog(supabase, {
            studioCourseId,
            courseKey: asString(payload.course_key),
            productKey: boundCompanyProductKey ?? asString(payload.product_key),
            issuerKind,
            issuerOrganizationId,
            audience: syncAudience,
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
        const categoryId = asString(payload.category_id);
        if (categoryId) {
          const assigned = await assignStudioCourseCategory(supabase, studioCourseId, categoryId);
          if (assigned) return assigned;
        }
        const actionRow = (data ?? {}) as { ok?: boolean; title?: string };
        const sellerSyncFailed = Boolean(sellerCatalog && sellerCatalog.ok === false);
        if (actionRow.ok !== false && !sellerSyncFailed) {
          const sellerHref =
            issuerKind === "platform" &&
            (requestedAudience === "aipify_sellers" ||
              requestedAudience === "growth_partners" ||
              certificationRequired);
          publishNotice = await notifyAcademyCoursePublished(supabase, {
            courseId: studioCourseId,
            courseTitle: asString(payload.title) ?? actionRow.title ?? studioCourseId,
            issuerKind,
            actionHref: sellerHref
              ? "/app/sales-partner/academy"
              : `/app/academy/courses/${studioCourseId}`,
            locale: asString(payload.locale) ?? "en",
          });
        }
        if (sellerSyncFailed) {
          const refreshFailed = await supabase.rpc("get_academy_studio_center", { p_surface: surface });
          return NextResponse.json(
            {
              error: sellerCatalog && sellerCatalog.ok === false ? sellerCatalog.error : "sync_failed",
              seller_catalog: sellerCatalog,
              center: refreshFailed.error ? undefined : await studioCenterFromRpc(refreshFailed.data),
            },
            { status: 409 },
          );
        }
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
        publish_notice: publishNotice,
        center: await studioCenterFromRpc(refresh.data),
      });
    }

    return NextResponse.json({ action: data, seller_catalog: sellerCatalog, publish_notice: publishNotice });
  } catch {
    return NextResponse.json({ error: "Academy action failed" }, { status: 500 });
  }
}
