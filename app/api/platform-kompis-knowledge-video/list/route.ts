import { NextResponse } from "next/server";
import {
  isKompisKnowledgeVideoPersistenceEnabled,
  isKompisKnowledgeVideoStorageEnabled,
  knowledgeVideoUnavailablePayload,
  parseKompisKnowledgeVideoList,
} from "@/lib/platform-kompis-knowledge-video";
import { createClient } from "@/lib/supabase/server";

/**
 * Platform admin list — fails closed until SQL YES + persistence flag.
 * APP / Growth Partner consumers use separate authorized read routes (Agent 2 / 4).
 */
export async function GET() {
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
        {
          ...knowledgeVideoUnavailablePayload(),
          items: [],
        },
        { status: 200 },
      );
    }

    const { data, error } = await supabase.rpc("list_kompis_knowledge_videos_admin");
    if (error) {
      return NextResponse.json(
        {
          ok: false,
          reason: "rpc_failed",
          persistenceEnabled: true,
          message: error.message,
          items: [],
        },
        { status: 400 },
      );
    }

    return NextResponse.json({
      ok: true,
      persistenceEnabled: true,
      storageEnabled: isKompisKnowledgeVideoStorageEnabled(),
      items: parseKompisKnowledgeVideoList(data),
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "failed", items: [], persistenceEnabled: false },
      { status: 500 },
    );
  }
}
