import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  buildKompisKnowledgeVideoStoragePath,
  isKompisKnowledgeVideoPersistenceEnabled,
  isKompisKnowledgeVideoStorageEnabled,
  knowledgeVideoUnavailablePayload,
  KOMPIS_KNOWLEDGE_VIDEO_SIGNED_URL_TTL_SECONDS,
  KOMPIS_KNOWLEDGE_VIDEO_STORAGE_BUCKET,
  KOMPIS_KNOWLEDGE_VIDEO_STORAGE_CONTRACT,
  validateKompisKnowledgeVideoUpload,
} from "@/lib/platform-kompis-knowledge-video";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

/**
 * Platform admin signed upload intent for private MP4.
 * Admin proof via Knowledge Video admin RPC; mint via service role (no service key to browser).
 * Fail-closed until storage YES + env gate.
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
    if (!isKompisKnowledgeVideoStorageEnabled()) {
      return NextResponse.json(
        {
          ok: false,
          error: "storage_pending",
          reason: "storage_env_required",
          message: "Private MP4 storage is not enabled in this environment.",
        },
        { status: 409 },
      );
    }

    // Canonical admin gate — same RPC used by Knowledge Center list.
    const { error: adminError } = await supabase.rpc("list_kompis_knowledge_videos_admin");
    if (adminError) {
      return NextResponse.json(
        { ok: false, error: "forbidden", detail: adminError.message },
        { status: 403 },
      );
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const filename = typeof body?.filename === "string" ? body.filename : "";
    const mimeType = typeof body?.mime_type === "string" ? body.mime_type : null;
    const byteSize = typeof body?.byte_size === "number" ? body.byte_size : null;
    const validation = validateKompisKnowledgeVideoUpload({
      source: "upload_mp4",
      mimeType,
      byteSize,
    });
    if (!validation.ok) {
      return NextResponse.json(
        { ok: false, error: "validation_failed", reason: validation.reason },
        { status: 400 },
      );
    }
    if ((byteSize ?? 0) > KOMPIS_KNOWLEDGE_VIDEO_STORAGE_CONTRACT.maxUploadBytes) {
      return NextResponse.json(
        { ok: false, error: "validation_failed", reason: "invalid_size" },
        { status: 400 },
      );
    }

    const videoId =
      typeof body?.video_id === "string" && /^[0-9a-f-]{36}$/i.test(body.video_id)
        ? body.video_id
        : randomUUID();
    const storagePath = buildKompisKnowledgeVideoStoragePath({
      videoId,
      versionLabel: "v1",
      filename: filename || "training.mp4",
    });
    if (!storagePath) {
      return NextResponse.json(
        { ok: false, error: "validation_failed", reason: "invalid_filename" },
        { status: 400 },
      );
    }

    const service = createServiceRoleClient();
    const { data, error } = await service.storage
      .from(KOMPIS_KNOWLEDGE_VIDEO_STORAGE_BUCKET)
      .createSignedUploadUrl(storagePath);
    if (error || !data?.signedUrl || !data.token) {
      return NextResponse.json(
        {
          ok: false,
          error: "signed_upload_failed",
          detail: error?.message ?? "missing_signed_upload",
        },
        { status: 503 },
      );
    }

    return NextResponse.json({
      ok: true,
      bucket: KOMPIS_KNOWLEDGE_VIDEO_STORAGE_BUCKET,
      video_id: videoId,
      storage_path: storagePath,
      signed_url: data.signedUrl,
      token: data.token,
      ttl_seconds: KOMPIS_KNOWLEDGE_VIDEO_SIGNED_URL_TTL_SECONDS,
      max_bytes: KOMPIS_KNOWLEDGE_VIDEO_STORAGE_CONTRACT.maxUploadBytes,
      allowed_mime: KOMPIS_KNOWLEDGE_VIDEO_STORAGE_CONTRACT.allowedMime,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "failed" }, { status: 500 });
  }
}
