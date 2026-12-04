import { NextRequest, NextResponse } from "next/server";
import {
  authorizeKompisKnowledgeVideoSignedPlayback,
  isKompisKnowledgeVideoPersistenceEnabled,
  knowledgeVideoUnavailablePayload,
  parseKompisKnowledgeVideo,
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
 * Authorize short-lived private MP4 playback.
 * Does not mint until persistence + storage YES; never returns a public bucket URL.
 * Video metadata comes only from eligibility-gated get_kompis_knowledge_video (V2).
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    if (!isKompisKnowledgeVideoPersistenceEnabled()) {
      return NextResponse.json(knowledgeVideoUnavailablePayload(), { status: 409 });
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const videoId = typeof body?.video_id === "string" ? body.video_id : "";
    const workspaceParam = typeof body?.workspace === "string" ? body.workspace : "app";
    const locale = typeof body?.locale === "string" ? body.locale : "en";
    const productRefs = Array.isArray(body?.product_refs)
      ? body.product_refs.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      : [];
    const panelRefs = Array.isArray(body?.panel_refs)
      ? body.panel_refs.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      : [];
    if (!videoId) {
      return NextResponse.json({ ok: false, error: "video_id_required" }, { status: 400 });
    }
    if (!(WORKSPACES as readonly string[]).includes(workspaceParam)) {
      return NextResponse.json({ ok: false, error: "workspace_not_allowed" }, { status: 403 });
    }

    const access = await resolvePlatformKompisAskAccess({
      supabase,
      requestedWorkspace: workspaceParam as PlatformKompisWorkspace,
    });
    if (!access.ok) {
      return NextResponse.json({ ok: false, error: access.error }, { status: access.status });
    }

    const { data, error } = await supabase.rpc("get_kompis_knowledge_video", {
      p_video_id: videoId,
      p_locale: locale,
      p_product_refs: productRefs.length > 0 ? productRefs : null,
      p_panel_refs: panelRefs.length > 0 ? panelRefs : null,
      p_requested_workspace: access.workspace,
    });
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }
    const video = parseKompisKnowledgeVideo(data);
    if (!video) {
      return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
    }

    const scope = buildPlatformKompisScope({
      workspace: access.workspace,
      locale,
      organizationId: access.organizationId,
      programScopeId: access.programScopeId,
      isPlatformOperator: access.isPlatformOperator,
    });
    const authz = authorizeKompisKnowledgeVideoSignedPlayback({ video, scope });
    if (!authz.ok) {
      return NextResponse.json({ ok: false, error: authz.reason }, { status: 403 });
    }

    return NextResponse.json({
      ok: true,
      authorized: true,
      path: authz.path,
      expiresIn: authz.expiresIn,
      bucket: authz.bucket,
      /** Storage mint remains separate YES — client must not invent public URLs. */
      signedUrl: null,
      mintPendingStorageYes: true,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "failed" }, { status: 500 });
  }
}
