import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { ReviewAction } from "@/lib/platform/intelligence-engine";
import { assertIntelligenceReviewAction } from "@/lib/platform/intelligence-policy-contract";

type ReviewBody = {
  action: ReviewAction;
  notes?: string;
};

const VALID_ACTIONS: ReviewAction[] = [
  "approve_global",
  "keep_internal",
  "needs_more_evidence",
  "reject",
  "approve",
  "request_more_data",
];

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as ReviewBody;
    if (!body.action || !VALID_ACTIONS.includes(body.action)) {
      return NextResponse.json({ error: "Action required" }, { status: 400 });
    }

    const { data: isAdmin, error: adminError } = await supabase.rpc("is_platform_admin");
    if (adminError || isAdmin !== true) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 403 });
    }

    // Notes must remain metadata — reject structured content keys if caller sends an object-shaped notes payload via JSON string abuse.
    let notesPayload: Record<string, unknown> | null = null;
    if (body.notes && body.notes.trim().startsWith("{")) {
      try {
        const parsed = JSON.parse(body.notes) as unknown;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          notesPayload = parsed as Record<string, unknown>;
        }
      } catch {
        // plain text notes are fine
      }
    }

    const gate = assertIntelligenceReviewAction({
      action: body.action,
      actorIsPlatformAdmin: true,
      recordsHumanReview: true, // review_intelligence_pattern always inserts intelligence_reviews
      notesPayload,
    });
    if (!gate.ok) {
      return NextResponse.json({ ok: false, error: gate.reason }, { status: 400 });
    }

    const { data, error } = await supabase.rpc("review_intelligence_pattern", {
      p_pattern_id: id,
      p_action: body.action,
      p_notes: body.notes ?? null,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Failed to review pattern" }, { status: 500 });
  }
}
