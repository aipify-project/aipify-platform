import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { assertPaidTranslationStartAllowed } from "@/lib/platform-knowledge-translation";
import {
  getMemoryTranslationJob,
  updateMemoryTranslationJob,
} from "@/lib/platform-knowledge-translation/job-store";

/**
 * Explicit start gate. Paid mass translation is blocked until pricing/budget YES.
 * Mock Staging fixtures require separate owner approval + durable Core store.
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = (await request.json()) as Record<string, unknown>;
    if (body.confirm !== "start_translation_job") {
      return NextResponse.json({ error: "confirmation_required" }, { status: 400 });
    }

    const jobId = typeof body.job_id === "string" ? body.job_id : "";
    const job = getMemoryTranslationJob(jobId);
    if (!job) return NextResponse.json({ error: "job_not_found" }, { status: 404 });

    const paid = assertPaidTranslationStartAllowed(job.plan.cost);
    if (!paid.ok) {
      return NextResponse.json(
        {
          error: paid.code,
          job,
          note: "Paid knowledge translation stays blocked until an authoritative tariff and budget cap are registered, and durable Core jobs are YES-applied.",
        },
        { status: 403 },
      );
    }

    // Reachable only after pricing becomes available — still require Core durable store.
    return NextResponse.json(
      {
        error: "durable_store_required",
        job: updateMemoryTranslationJob(jobId, {
          status: "failed",
          lastError: "durable_store_required",
        }),
      },
      { status: 503 },
    );
  } catch {
    return NextResponse.json({ error: "start_failed" }, { status: 500 });
  }
}
