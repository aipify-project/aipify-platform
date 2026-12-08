import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { listMemoryTranslationJobs } from "@/lib/platform-knowledge-translation/job-store";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    return NextResponse.json({
      ok: true,
      persistence: "memory_dev",
      jobs: listMemoryTranslationJobs(),
      note: "Durable Core job storage requires a separate owner YES. Listed jobs are process-local.",
    });
  } catch {
    return NextResponse.json({ error: "jobs_failed" }, { status: 500 });
  }
}
