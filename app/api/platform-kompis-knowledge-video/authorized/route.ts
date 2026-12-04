import { NextRequest, NextResponse } from "next/server";
import {
  buildKompisKnowledgeVideoRecommendations,
  isKompisKnowledgeVideoPersistenceEnabled,
  knowledgeVideoUnavailablePayload,
  parseKompisKnowledgeVideoList,
} from "@/lib/platform-kompis-knowledge-video";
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
 * Server resolves scope — never trust client audiences alone.
 * Merchant sales partner is intentionally excluded unless SQL + scope later allow.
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

    const workspaceParam = request.nextUrl.searchParams.get("workspace") ?? "app";
    const workspace = (WORKSPACES as readonly string[]).includes(workspaceParam)
      ? (workspaceParam as PlatformKompisWorkspace)
      : null;
    if (!workspace) {
      return NextResponse.json(
        { ok: false, error: "workspace_not_allowed", recommendations: [] },
        { status: 403 },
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

    const { data, error } = await supabase.rpc("list_kompis_knowledge_videos_authorized", {
      p_workspace: workspace,
      p_locale: locale,
    });
    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message, recommendations: [] },
        { status: 400 },
      );
    }

    const scope = buildPlatformKompisScope({
      workspace,
      locale,
      isPlatformOperator: workspace === "platform" || workspace === "support",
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
