import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { listCoreTranslationJobs } from "@/lib/platform-knowledge-translation/core-job-store";
import { listMemoryTranslationJobs } from "@/lib/platform-knowledge-translation/job-store";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const { data: isAdmin, error: adminError } = await supabase.rpc("is_platform_admin");
    if (adminError || isAdmin !== true) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const coreJobs = await listCoreTranslationJobs(supabase);
    if (coreJobs) {
      return NextResponse.json({
        ok: true,
        persistence: "core_rpc",
        jobs: coreJobs,
        note: "Jobs loaded from durable Core translation store.",
      });
    }

    return NextResponse.json({
      ok: true,
      persistence: "memory_dev",
      jobs: listMemoryTranslationJobs(),
      note: "Durable Core job storage unavailable on this environment. Listed jobs are process-local.",
    });
  } catch {
    return NextResponse.json({ error: "jobs_failed" }, { status: 500 });
  }
}
