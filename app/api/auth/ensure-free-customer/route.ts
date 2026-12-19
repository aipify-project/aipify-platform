import { NextResponse } from "next/server";
import { ensureDirectFreeAipifyCustomer } from "@/lib/registration/ensure-direct-free-customer";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function POST() {
  const supabase = await createClient();
  const user = await getAuthenticatedUserFromSession(supabase);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
  }

  const result = await ensureDirectFreeAipifyCustomer(supabase);
  if (!result.ok && result.reason === "writer_unavailable") {
    return NextResponse.json(
      { ok: false, reason: "unavailable" },
      { status: 503, headers: NO_STORE },
    );
  }

  return NextResponse.json(result, { headers: NO_STORE });
}
