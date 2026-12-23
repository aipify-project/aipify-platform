import { NextRequest, NextResponse } from "next/server";
import {
  authorizeKompisKnowledgeVideoSignedPlayback,
  isKompisKnowledgeVideoPersistenceEnabled,
  isKompisKnowledgeVideoStorageEnabled,
  knowledgeVideoUnavailablePayload,
  KOMPIS_KNOWLEDGE_VIDEO_SIGNED_URL_TTL_SECONDS,
  KOMPIS_KNOWLEDGE_VIDEO_STORAGE_BUCKET,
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
 * Authorize short-lived private MP4 playback.
 * Scope from resolvePlatformKompisAskAccess; metadata from service_role internal filter.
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
    const requestedRaw = typeof body?.locale === "string" ? body.locale.trim() : "";
    const locale = requestedRaw
      ? matchCustomerActiveLocale(requestedRaw)
      : matchCustomerActiveLocale(await getLocale());
    if (!locale) {
      return NextResponse.json({ ok: false, error: "missing_locale_copy" }, { status: 400 });
    }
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

    const scope = buildPlatformKompisScope({
      workspace: access.workspace,
      locale,
      organizationId: access.organizationId,
      programScopeId: access.programScopeId,
      isPlatformOperator: access.isPlatformOperator,
    });
    if (scope.audiences.length === 0) {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const service = createServiceRoleClient();
    const { data, error } = await service.rpc("_kompis_knowledge_video_filter_internal", {
      p_request_audiences: [...scope.audiences],
      p_workspace: access.workspace,
      p_program_scope: access.programScopeId,
      p_allowed_product_refs: [],
      p_allowed_panel_refs: [],
      p_locale: locale,
      p_video_id: videoId,
    });
    if (error) {
      return NextResponse.json({ ok: false, error: "read_failed" }, { status: 400 });
    }

    const payload = (data ?? {}) as { items?: unknown };
    const items = parseKompisKnowledgeVideoList(payload.items);
    const video = items[0] ?? null;
    if (!video) {
      return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
    }

    const authz = authorizeKompisKnowledgeVideoSignedPlayback({ video, scope });
    if (!authz.ok) {
      return NextResponse.json({ ok: false, error: authz.reason }, { status: 403 });
    }

    if (!isKompisKnowledgeVideoStorageEnabled()) {
      return NextResponse.json({
        ok: true,
        authorized: true,
        path: authz.path,
        expiresIn: authz.expiresIn,
        bucket: authz.bucket,
        signedUrl: null,
        mintPendingStorageYes: true,
      });
    }

    const ttl = Math.min(
      authz.expiresIn,
      KOMPIS_KNOWLEDGE_VIDEO_SIGNED_URL_TTL_SECONDS,
    );
    const { data: signed, error: signedError } = await service.storage
      .from(KOMPIS_KNOWLEDGE_VIDEO_STORAGE_BUCKET)
      .createSignedUrl(authz.path, ttl);
    if (signedError || !signed?.signedUrl) {
      return NextResponse.json(
        {
          ok: false,
          error: "signed_url_failed",
          detail: signedError?.message ?? "missing_signed_url",
        },
        { status: 503 },
      );
    }

    return NextResponse.json({
      ok: true,
      authorized: true,
      path: authz.path,
      expiresIn: ttl,
      bucket: authz.bucket,
      signedUrl: signed.signedUrl,
      mintPendingStorageYes: false,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "failed" }, { status: 500 });
  }
}
