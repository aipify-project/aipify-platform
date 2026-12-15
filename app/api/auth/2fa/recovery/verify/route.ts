import { NextResponse } from "next/server";
import { deriveSessionFingerprint } from "@/lib/auth/two-factor";
import {
  mapTwoFactorError,
  requireAuthenticatedUser,
} from "@/lib/auth/two-factor/api";
import { createClient } from "@/lib/supabase/server";

type Body = {
  challengeId?: string;
  code?: string;
};

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Body;
    const challengeId = body.challengeId?.trim();
    const code = body.code?.trim();

    if (!challengeId || !code) {
      return NextResponse.json(
        { error: "codeRequired" },
        { status: 400, headers: NO_STORE },
      );
    }

    const supabase = await createClient();
    const user = await requireAuthenticatedUser(supabase);
    if (!user) {
      return NextResponse.json(
        { error: "unauthorized" },
        { status: 401, headers: NO_STORE },
      );
    }

    const { data, error } = await supabase.rpc("verify_two_factor_challenge", {
      p_challenge_id: challengeId,
      p_code: code,
      p_use_recovery: true,
    });

    if (error) {
      return NextResponse.json(
        { error: mapTwoFactorError(error.message) },
        { status: 400, headers: NO_STORE },
      );
    }

    const result = data as { ok?: boolean; error?: string; locked?: boolean };
    if (!result?.ok) {
      return NextResponse.json(
        {
          error: result.locked
            ? "challengeLocked"
            : mapTwoFactorError(result.error ?? "invalid_code"),
        },
        { status: 400, headers: NO_STORE },
      );
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.access_token) {
      const fingerprint = deriveSessionFingerprint(session.access_token);
      await supabase.rpc("mark_session_two_factor_verified", {
        p_session_fingerprint: fingerprint,
      });
    }

    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "generic" }, { status: 500, headers: NO_STORE });
  }
}
