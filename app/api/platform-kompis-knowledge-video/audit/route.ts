import { NextRequest, NextResponse } from "next/server";
import {
  isKompisKnowledgeVideoPersistenceEnabled,
  knowledgeVideoUnavailablePayload,
} from "@/lib/platform-kompis-knowledge-video";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

/**
 * Platform-admin publication history for one video.
 * Uses existing audit table via service role after authenticated admin gate — no new SQL.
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
      return NextResponse.json(knowledgeVideoUnavailablePayload(), { status: 409 });
    }

    const videoId = request.nextUrl.searchParams.get("video_id")?.trim() ?? "";
    if (!videoId || !/^[0-9a-f-]{36}$/i.test(videoId)) {
      return NextResponse.json({ ok: false, error: "video_id_required" }, { status: 400 });
    }

    const adminGate = await supabase.rpc("list_kompis_knowledge_videos_admin");
    if (adminGate.error) {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const service = createServiceRoleClient();
    const { data, error } = await service
      .from("kompis_knowledge_video_audit")
      .select("id, event_type, summary, actor_user_id, created_at")
      .eq("video_id", videoId)
      .order("created_at", { ascending: false })
      .limit(40);

    if (error) {
      return NextResponse.json({ ok: false, error: error.message, events: [] }, { status: 400 });
    }

    const events = Array.isArray(data)
      ? data.map((row) => ({
          id: String(row.id),
          eventType: String(row.event_type ?? ""),
          summary: String(row.summary ?? ""),
          actorUserId: row.actor_user_id ? String(row.actor_user_id) : null,
          createdAt: String(row.created_at ?? ""),
        }))
      : [];

    return NextResponse.json({ ok: true, events });
  } catch {
    return NextResponse.json({ ok: false, error: "failed", events: [] }, { status: 500 });
  }
}
