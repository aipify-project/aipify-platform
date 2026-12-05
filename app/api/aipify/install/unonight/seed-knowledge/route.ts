import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Do not import lib/aipify/pilot/import-knowledge here.
 * That module uses node:fs + process.cwd(); Turbopack NFT has merged it into
 * Knowledge Center client chunks (KnowledgeCenterWorkspace + node:fs).
 * Pilot seed file import is paused until a non-traced server loader exists.
 */
export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    return NextResponse.json(
      {
        error:
          "Pilot knowledge seed file import is temporarily unavailable while Production bundling is stabilized.",
      },
      { status: 503 },
    );
  } catch {
    return NextResponse.json({ error: "Failed to seed knowledge" }, { status: 500 });
  }
}
