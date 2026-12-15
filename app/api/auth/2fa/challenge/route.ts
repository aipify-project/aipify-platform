import { NextResponse } from "next/server";
import { getClientIpHash } from "@/lib/auth/two-factor/request";
import { requireAuthenticatedUser } from "@/lib/auth/two-factor/api";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function POST() {
  try {
    const supabase = await createClient();
    const user = await requireAuthenticatedUser(supabase);
    if (!user) {
      return NextResponse.json(
        { error: "unauthorized" },
        { status: 401, headers: NO_STORE },
      );
    }

    const ipHash = await getClientIpHash();
    const { data: challengeId, error } = await supabase.rpc("create_two_factor_challenge", {
      p_ip_hash: ipHash,
    });

    if (error || !challengeId) {
      const message = (error?.message ?? "").toLowerCase();
      const code =
        message.includes("unauthorized")
          ? "unauthorized"
          : message.includes("not enabled") || message.includes("not_enabled")
            ? "notEnabled"
            : "challengeCreateFailed";
      return NextResponse.json({ error: code }, { status: 400, headers: NO_STORE });
    }

    return NextResponse.json({ challengeId }, { headers: NO_STORE });
  } catch {
    return NextResponse.json(
      { error: "challengeCreateFailed" },
      { status: 500, headers: NO_STORE },
    );
  }
}
