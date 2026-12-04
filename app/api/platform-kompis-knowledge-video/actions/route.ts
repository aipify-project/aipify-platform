import { NextRequest, NextResponse } from "next/server";
import {
  isKompisKnowledgeVideoPersistenceEnabled,
  knowledgeVideoUnavailablePayload,
  parseKompisKnowledgeVideoList,
  validateKompisKnowledgeVideoUpload,
  type KompisKnowledgeVideoSource,
} from "@/lib/platform-kompis-knowledge-video";
import { parsePlatformKompisAudiences } from "@/lib/platform-kompis/audiences";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_ACTIONS = new Set([
  "create_draft",
  "update_draft",
  "set_preview",
  "publish_internal",
  "publish_public",
  "archive",
  "reject",
  "replace_version",
]);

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
    if (!body || typeof body.action !== "string" || !ALLOWED_ACTIONS.has(body.action)) {
      return NextResponse.json({ ok: false, error: "invalid_action" }, { status: 400 });
    }

    const source = body.source as KompisKnowledgeVideoSource | undefined;
    if (source === "youtube_id" || source === "upload_mp4") {
      const validation = validateKompisKnowledgeVideoUpload({
        source,
        youtubeVideoId:
          typeof body.youtube_video_id === "string" ? body.youtube_video_id : null,
        mimeType: typeof body.mime_type === "string" ? body.mime_type : null,
        byteSize: typeof body.byte_size === "number" ? body.byte_size : null,
      });
      if (!validation.ok) {
        return NextResponse.json(
          { ok: false, error: "validation_failed", reason: validation.reason },
          { status: 400 },
        );
      }
    }
    if (body.action === "create_draft" && source === "upload_mp4") {
      const storagePath =
        typeof body.storage_path === "string" ? body.storage_path.trim() : "";
      if (!storagePath) {
        return NextResponse.json(
          {
            ok: false,
            error: "storage_pending",
            reason: "mp4_storage_yes_required",
            message:
              "MP4 drafts require private storage path registration after storage SQL YES. Use YouTube ID until then.",
          },
          { status: 409 },
        );
      }
    }

    const audiences = parsePlatformKompisAudiences(body.audiences);
    if (
      (body.action === "publish_internal" || body.action === "publish_public") &&
      audiences.length === 0
    ) {
      return NextResponse.json(
        { ok: false, error: "empty_audiences", message: "Publish requires explicit audiences." },
        { status: 400 },
      );
    }
    if (body.action === "publish_public" && body.public_publish_approved !== true) {
      return NextResponse.json(
        {
          ok: false,
          error: "public_approval_required",
          message: "Public publish requires separate explicit approval.",
        },
        { status: 400 },
      );
    }

    const { data, error } = await supabase.rpc("record_kompis_knowledge_video_action", {
      p_payload: {
        ...body,
        audiences,
      },
    });
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      persistenceEnabled: true,
      items: parseKompisKnowledgeVideoList(data),
    });
  } catch {
    return NextResponse.json({ ok: false, error: "failed" }, { status: 500 });
  }
}
