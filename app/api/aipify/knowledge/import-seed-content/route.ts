import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Do not import lib/aipify/knowledge/import-seed from this route.
 * That module walks the filesystem with node:fs; Turbopack NFT has merged it
 * into Knowledge Center client chunks (node:fs external in app-client).
 * Seed file import stays available via scripts/verify-kc-canonical-articles.ts
 * until a server-only loader is reintroduced without bundler tracing.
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
          "Knowledge seed file import is temporarily unavailable while Production bundling is stabilized.",
      },
      { status: 503 },
    );
  } catch {
    return NextResponse.json({ error: "Import failed" }, { status: 500 });
  }
}
