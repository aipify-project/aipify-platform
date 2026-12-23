import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildConsolidatedPeerPacket } from "@/lib/aipify-booking-rental/v7/peer-handoffs";

/** Coordination packet for Agents 1/2/4 — auth required; no secrets. */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    return NextResponse.json(buildConsolidatedPeerPacket());
  } catch {
    return NextResponse.json({ error: "Failed peer readiness packet" }, { status: 500 });
  }
}
