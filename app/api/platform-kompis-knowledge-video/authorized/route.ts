import { NextRequest, NextResponse } from "next/server";
import {
  buildKompisKnowledgeVideoRecommendations,
  isKompisKnowledgeVideoPersistenceEnabled,
  knowledgeVideoUnavailablePayload,
  parseKompisKnowledgeVideoList,
} from "@/lib/platform-kompis-knowledge-video";
import { resolvePlatformKompisAskAccess } from "@/lib/platform-kompis/resolve-ask-access";
import { buildPlatformKompisScope, type PlatformKompisWorkspace } from "@/lib/platform-kompis/scope";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

const WORKSPACES: readonly PlatformKompisWorkspace[] = [
  "app",
  "growth_partner",
  "platform",
  "support",
];

/**
 * Authorized consumer read — FAQ V3 pattern.
 * resolvePlatformKompisAskAccess derives scope; service_role calls internal filter.
 * Raw client product/panel/workspace never grant access.
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    if (!isKompisKnowledgeVideoPersistenceEnabled()) {
      return NextResponse.json(
        { ...knowledgeVideoUnavailablePayload(), recommendations: [] },
        { status: 200 },
      );
    }

    const workspaceHint = request.nextUrl.searchParams.get("workspace") ?? "app";
    const requested = (WORKSPACES as readonly string[]).includes(workspaceHint)
      ? (workspaceHint as PlatformKompisWorkspace)
      : null;
    if (!requested) {
      return NextResponse.json(
        { ok: false, error: "workspace_not_allowed", recommendations: [] },
        { status: 403 },
      );
    }

    const access = await resolvePlatformKompisAskAccess({
      supabase,
      requestedWorkspace: requested,
    });
    if (!access.ok) {
      return NextResponse.json(
        { ok: false, error: access.error, recommendations: [] },
        { status: access.status },
      );
    }

    const requestedRaw = (request.nextUrl.searchParams.get("locale") ?? "").trim();
    const locale = requestedRaw
      ? matchCustomerActiveLocale(requestedRaw)
      : matchCustomerActiveLocale(await getLocale());
    if (!locale) {
      return NextResponse.json(
        { ok: false, error: "missing_locale_copy", recommendations: [] },
        { status: 400 },
      );
    }
    // Client product/panel query params are ignored for authorization.
    // Server-derived allowlists only (empty = fail closed on targeted videos).
    const serverProductRefs: string[] = [];
    const serverPanelRefs: string[] = [];

    const scope = buildPlatformKompisScope({
      workspace: access.workspace,
      locale,
      organizationId: access.organizationId,
      programScopeId: access.programScopeId,
      isPlatformOperator: access.isPlatformOperator,
    });
    if (scope.audiences.length === 0) {
      return NextResponse.json(
        { ok: false, error: "forbidden", recommendations: [] },
        { status: 403 },
      );
    }

    const service = createServiceRoleClient();
    const { data, error } = await service.rpc("_kompis_knowledge_video_filter_internal", {
      p_request_audiences: [...scope.audiences],
      p_workspace: access.workspace,
      p_program_scope: access.programScopeId,
      p_allowed_product_refs: serverProductRefs,
      p_allowed_panel_refs: serverPanelRefs,
      p_locale: locale,
      p_video_id: null,
    });
    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message, recommendations: [] },
        { status: 400 },
      );
    }

    const payload = (data ?? {}) as { items?: unknown; denied_merchant_excluded?: boolean };
    if (payload.denied_merchant_excluded) {
      return NextResponse.json(
        { ok: false, error: "merchant_excluded", recommendations: [] },
        { status: 403 },
      );
    }

    const videos = parseKompisKnowledgeVideoList(payload.items);
    const recommendations = buildKompisKnowledgeVideoRecommendations(videos, scope, {
      allowedProductRefs: serverProductRefs,
      allowedPanelRefs: serverPanelRefs,
    });

    return NextResponse.json({
      ok: true,
      persistenceEnabled: true,
      recommendations,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "failed", recommendations: [] },
      { status: 500 },
    );
  }
}
