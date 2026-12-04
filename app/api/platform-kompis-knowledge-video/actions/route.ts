import { NextRequest, NextResponse } from "next/server";
import {
  isKompisKnowledgeVideoPersistenceEnabled,
  isKompisKnowledgeVideoPath,
  isKompisKnowledgeVideoStorageEnabled,
  knowledgeVideoUnavailablePayload,
  listKompisKnowledgeVideoCaptionLocales,
  parseKompisKnowledgeVideoList,
  validateKompisKnowledgeVideoUpload,
  type KompisKnowledgeVideoSource,
} from "@/lib/platform-kompis-knowledge-video";
import { parsePlatformKompisAudiences } from "@/lib/platform-kompis/audiences";
import { createClient } from "@/lib/supabase/server";

const AUTHORITATIVE_LOCALES = new Set(
  listKompisKnowledgeVideoCaptionLocales().map((locale) => locale.toLowerCase()),
);

function resolveServerLocales(raw: unknown, required: boolean): string[] | null {
  const allowed = AUTHORITATIVE_LOCALES;
  if (Array.isArray(raw)) {
    const next: string[] = [];
    for (const item of raw) {
      if (typeof item !== "string") continue;
      const locale = item.trim().toLowerCase();
      if (!allowed.has(locale)) continue;
      if (!next.includes(locale)) next.push(locale);
    }
    if (next.length > 0) return next;
  }
  if (required) return [...listKompisKnowledgeVideoCaptionLocales()];
  return null;
}

const ALLOWED_ACTIONS = new Set([
  "create_draft",
  "update_draft",
  "update_targeting",
  "set_preview",
  "approve_public",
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
      if (!isKompisKnowledgeVideoStorageEnabled()) {
        return NextResponse.json(
          {
            ok: false,
            error: "storage_pending",
            reason: "mp4_storage_yes_required",
            message:
              "MP4 drafts require private storage activation. Use YouTube ID until then.",
          },
          { status: 409 },
        );
      }
      const storagePath =
        typeof body.storage_path === "string" ? body.storage_path.trim() : "";
      if (!storagePath || !isKompisKnowledgeVideoPath(storagePath)) {
        return NextResponse.json(
          {
            ok: false,
            error: "validation_failed",
            reason: "invalid_storage_path",
            message: "MP4 drafts require a validated private storage path from upload-intent.",
          },
          { status: 400 },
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
    // V3: public approval is a separate approve_public action on the row.
    // Never treat caller-supplied public_publish_approved as approval evidence.
    const { public_publish_approved: _ignoredPublicApproval, ...safeBody } = body;

    const localesRequired =
      body.action === "create_draft" ||
      body.action === "update_draft" ||
      body.action === "update_targeting";
    const locales = resolveServerLocales(body.locales, body.action === "create_draft");
    if (localesRequired && locales !== null && locales.length === 0) {
      return NextResponse.json(
        { ok: false, error: "locales_required", message: "Locales must come from the Core locale registry." },
        { status: 400 },
      );
    }

    const { data, error } = await supabase.rpc("record_kompis_knowledge_video_action", {
      p_payload: {
        ...safeBody,
        audiences,
        ...(locales ? { locales } : {}),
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
