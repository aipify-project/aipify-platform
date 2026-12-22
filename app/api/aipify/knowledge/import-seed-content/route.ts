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
    if (!user) return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });

    return NextResponse.json(
      { error: "import_unavailable", error_code: "import_unavailable" },
      { status: 503 },
    );
  } catch {
    return NextResponse.json({ error: "import_failed", error_code: "import_failed" }, { status: 500 });
  }
}
