import { NextRequest, NextResponse } from "next/server";
import {
  buildKompisKnowledgeVideoRecommendations,
  isKompisKnowledgeVideoPersistenceEnabled,
  knowledgeVideoUnavailablePayload,
  parseKompisKnowledgeVideoList,
} from "@/lib/platform-kompis-knowledge-video";
import { resolvePlatformKompisAskAccess } from "@/lib/platform-kompis/resolve-ask-access";
import { buildPlatformKompisScope, type PlatformKompisWorkspace } from "@/lib/platform-kompis/scope";
import { createClient } from "@/lib/supabase/server";

const WORKSPACES: readonly PlatformKompisWorkspace[] = [
  "app",
  "growth_partner",
  "platform",
  "support",
];

/**
 * Authorized consumer read contract (APP / Growth Partner / internal).
 * Workspace is resolved server-side — never trust client workspace for SQL auth.
 * Merchant sales partner is intentionally excluded.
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

    const locale = request.nextUrl.searchParams.get("locale") ?? "en";
    const productRefs = (request.nextUrl.searchParams.get("product_refs") ?? "")
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const panelRefs = (request.nextUrl.searchParams.get("panel_refs") ?? "")
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);

    // V3 SQL derives audience/org from Core memberships; requested workspace is advisory only.
    const { data, error } = await supabase.rpc("list_kompis_knowledge_videos_authorized", {
      p_locale: locale,
      p_product_refs: productRefs.length > 0 ? productRefs : null,
      p_panel_refs: panelRefs.length > 0 ? panelRefs : null,
      p_requested_workspace: access.workspace,
    });
    if (error) {
      const message = error.message ?? "";
      if (/merchant_excluded/i.test(message)) {
        return NextResponse.json(
          { ok: false, error: "merchant_excluded", recommendations: [] },
          { status: 403 },
        );
      }
      return NextResponse.json(
        { ok: false, error: message, recommendations: [] },
        { status: 400 },
      );
    }

    const scope = buildPlatformKompisScope({
      workspace: access.workspace,
      locale,
      organizationId: access.organizationId,
      programScopeId: access.programScopeId,
      isPlatformOperator: access.isPlatformOperator,
    });
    const videos = parseKompisKnowledgeVideoList(data);
    const recommendations = buildKompisKnowledgeVideoRecommendations(videos, scope, {
      allowedProductRefs: productRefs,
      allowedPanelRefs: panelRefs,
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
