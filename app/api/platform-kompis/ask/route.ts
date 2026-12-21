import { NextRequest, NextResponse } from "next/server";
import { askPlatformKompis } from "@/lib/platform-kompis/ask";
import { buildPlatformKompisScope, type PlatformKompisWorkspace } from "@/lib/platform-kompis/scope";
import { resolvePlatformKompisAskAccess } from "@/lib/platform-kompis/resolve-ask-access";
import { resolveKompisBedriftEntitlement } from "@/lib/platform-kompis/resolve-bedrift-entitlement";
import {
  isKompisKnowledgeVideoPersistenceEnabled,
  parseKompisKnowledgeVideoList,
} from "@/lib/platform-kompis-knowledge-video";
import { getCustomerAppDictionaryForSplits, getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { LOCALES, type Locale } from "@/lib/i18n/config";

function asWorkspace(value: unknown): PlatformKompisWorkspace {
  switch (value) {
    case "platform":
    case "app":
    case "growth_partner":
    case "merchant_sales_partner":
    case "public":
    case "support":
      return value;
    default:
      return "app";
  }
}

function asRequestedLocale(value: unknown): Locale | null {
  if (typeof value === "string" && (LOCALES as readonly string[]).includes(value.trim())) {
    return value.trim() as Locale;
  }
  return null;
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const requestedWorkspace = asWorkspace(body.workspace);
    const locale = asRequestedLocale(body.locale) ?? (await getLocale());
    const pathname = typeof body.pathname === "string" ? body.pathname : "/";
    const message = typeof body.message === "string" ? body.message : "";

    const access = await resolvePlatformKompisAskAccess({
      supabase,
      requestedWorkspace,
    });
    if (!access.ok) {
      return NextResponse.json({ ok: false, error: access.error }, { status: access.status });
    }

    if (access.workspace !== "public") {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { assertCompanionAllowedDuringExam } = await import(
          "@/lib/certified-sales-partner/academy/exam-kompis-lock-server"
        );
        const examGate = await assertCompanionAllowedDuringExam(user.id);
        if (!examGate.allowed) {
          return NextResponse.json(
            {
              ok: false,
              error: examGate.reason,
              reason: examGate.reason,
              exam_kompis_lock: { active: true },
            },
            { status: examGate.status },
          );
        }
      }
    }

    const dictNamespaces =
      access.workspace === "public"
        ? (["platform", "marketing"] as const)
        : (["platform"] as const);
    const dict = await getDictionary(locale, [...dictNamespaces]);
    const customerAppDict = await getCustomerAppDictionaryForSplits(locale, [
      "companion",
      "companionPlatformKnowledge",
      "portalStructure",
      // commercialPackages.* feature labels live under the settings split.
      "settings",
      // Product store titles for APP commercial / entitlement answers.
      "customerCatalog",
      "navigation",
    ]);
    const t = createTranslator({ ...dict, customerApp: customerAppDict.customerApp });

    const hasKompisBedriftEntitlement = await resolveKompisBedriftEntitlement({
      supabase,
      workspace: access.workspace,
      organizationId: access.organizationId,
    });
    const scope = buildPlatformKompisScope({
      workspace: access.workspace,
      locale,
      organizationId: access.organizationId,
      programScopeId: access.programScopeId,
      isPlatformOperator: access.isPlatformOperator,
      // Bedrift internal knowledge requires explicit entitlement — never from APP login alone.
      hasKompisBedriftEntitlement,
    });

    // Never honor client-supplied organizationId for non-operator workspaces.
    if (
      typeof body.organizationId === "string" &&
      body.organizationId &&
      !scope.allowCrossTenantAggregates &&
      scope.organizationId &&
      body.organizationId !== scope.organizationId
    ) {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    let knowledgeVideos: ReturnType<typeof parseKompisKnowledgeVideoList> = [];
    if (isKompisKnowledgeVideoPersistenceEnabled() && scope.audiences.length > 0) {
      try {
        const service = createServiceRoleClient();
        const { data } = await service.rpc("_kompis_knowledge_video_filter_internal", {
          p_request_audiences: [...scope.audiences],
          p_workspace: access.workspace,
          p_program_scope: access.programScopeId,
          p_allowed_product_refs: [],
          p_allowed_panel_refs: [],
          p_locale: locale,
          p_video_id: null,
        });
        const payload = (data ?? {}) as { items?: unknown };
        knowledgeVideos = parseKompisKnowledgeVideoList(payload.items);
      } catch {
        knowledgeVideos = [];
      }
    }

    const result = await askPlatformKompis({
      message,
      pathname,
      scope,
      userRole: access.userRole,
      t,
      customerAppDict: customerAppDict.customerApp as Record<string, unknown>,
      knowledgeVideos,
      supabase,
      conversationHistory: body.conversationHistory,
    });

    if (!result.ok && result.errorCode === "empty_message") {
      return NextResponse.json({ ok: false, error: "empty_message" }, { status: 400 });
    }

    return NextResponse.json({
      ok: result.ok,
      answer: result.answer,
      sources: result.sources,
      actions: result.actions ?? [],
      productCards: result.productCards ?? [],
      pageContext: result.pageContext,
      workspace: access.workspace,
      modelRoute: {
        tier: result.modelRoute.tier,
        profileId: result.modelRoute.profileId,
        costClass: result.modelRoute.costClass,
      },
      confidence: result.confidence,
      usedTool: result.usedTool,
      videoRecommendations: result.videoRecommendations ?? [],
      components: result.components ?? [],
      error: result.errorCode,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "failed" }, { status: 500 });
  }
}
