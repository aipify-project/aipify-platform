import { NextRequest, NextResponse } from "next/server";
import {
  authorizeKompisKnowledgeVideoSignedPlayback,
  isKompisKnowledgeVideoPersistenceEnabled,
  knowledgeVideoUnavailablePayload,
  parseKompisKnowledgeVideo,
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
 * Authorize short-lived private MP4 playback.
 * Does not mint until persistence + storage YES; never returns a public bucket URL.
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
    if (!videoId) {
      return NextResponse.json({ ok: false, error: "video_id_required" }, { status: 400 });
    }
    if (!(WORKSPACES as readonly string[]).includes(workspaceParam)) {
      return NextResponse.json({ ok: false, error: "workspace_not_allowed" }, { status: 403 });
    }

    const { data, error } = await supabase.rpc("get_kompis_knowledge_video", {
      p_video_id: videoId,
    });
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }
    const video = parseKompisKnowledgeVideo(data);
    if (!video) {
      return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
    }

    const scope = buildPlatformKompisScope({
      workspace: workspaceParam as PlatformKompisWorkspace,
      locale,
      isPlatformOperator: workspaceParam === "platform" || workspaceParam === "support",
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
