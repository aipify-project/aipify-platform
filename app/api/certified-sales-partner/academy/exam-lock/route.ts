import { NextResponse } from "next/server";
import {
  clearExamKompisLock,
  getExamKompisLockForUser,
} from "@/lib/certified-sales-partner/academy/exam-kompis-lock-server";
import { requireCspAcademyApiAccess } from "@/lib/certified-sales-partner/academy/api-access";
import { CSP_EXAM_KOMPIS_LOCK_REASON } from "@/lib/certified-sales-partner/academy/exam-kompis-lock";
import { createClient } from "@/lib/supabase/server";

/**
 * GET — authoritative exam Kompis lock state for the authenticated candidate.
 * POST { action: "abandon" } — formal abandonment; clears lock and restores Kompis.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Companion polls this for every signed-in APP user. Non-sellers are never exam-locked.
    const gate = await requireCspAcademyApiAccess();
    if (!gate.ok) {
      if (gate.response.status === 401) return gate.response;
      return NextResponse.json({ active: false, reason: null });
    }

    const check = await getExamKompisLockForUser(gate.access.userId);
    if (!check.active) {
      return NextResponse.json({ active: false, reason: null });
    }
    return NextResponse.json({
      active: true,
      reason: check.reason ?? CSP_EXAM_KOMPIS_LOCK_REASON,
      product_key: check.payload.productKey,
      course_key: check.payload.courseKey,
      mode: check.payload.mode,
      expires_at: check.payload.expiresAt,
      fail_closed: check.failClosed === true,
    });
  } catch {
    // Fail closed: cannot safely establish state → treat as locked for UI (companion API does the same).
    return NextResponse.json(
      { active: true, reason: CSP_EXAM_KOMPIS_LOCK_REASON, fail_closed: true },
      { status: 200 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const gate = await requireCspAcademyApiAccess();
    if (!gate.ok) return gate.response;
    const supabase = gate.access.supabase;

    const body = (await request.json().catch(() => ({}))) as { action?: unknown };
    if (body.action !== "abandon") {
      return NextResponse.json({ error: "invalid_action" }, { status: 400 });
    }

    const check = await getExamKompisLockForUser(gate.access.userId);
    if (!check.active) {
      return NextResponse.json({ active: false, abandoned: false });
    }

    await clearExamKompisLock(supabase, "abandoned");
    return NextResponse.json({ active: false, abandoned: true });
  } catch {
    return NextResponse.json({ error: "exam_lock_abandon_failed" }, { status: 500 });
  }
}
