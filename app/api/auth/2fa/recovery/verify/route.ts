import { NextResponse } from "next/server";
import { deriveSessionFingerprint } from "@/lib/auth/two-factor";
import {
  mapTwoFactorError,
  requireAuthenticatedUser,
} from "@/lib/auth/two-factor/api";
import { createRouteHandlerSupabaseClient } from "@/lib/supabase/route-handler";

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

    const { supabase, applyCookies } = await createRouteHandlerSupabaseClient();
    const user = await requireAuthenticatedUser(supabase);
    if (!user) {
      return applyCookies(
        NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE }),
      );
    }

    const { data, error } = await supabase.rpc("verify_two_factor_challenge", {
      p_challenge_id: challengeId,
      p_code: code,
      p_use_recovery: true,
    });

    if (error) {
      return applyCookies(
        NextResponse.json(
          { error: mapTwoFactorError(error.message) },
          { status: 400, headers: NO_STORE },
        ),
      );
    }

    const result = data as { ok?: boolean; error?: string; locked?: boolean };
    if (!result?.ok) {
      return applyCookies(
        NextResponse.json(
          {
            error: result.locked
              ? "challengeLocked"
              : mapTwoFactorError(result.error ?? "invalid_code"),
          },
          { status: 400, headers: NO_STORE },
        ),
      );
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();
    const accessToken = session?.access_token;
    if (!accessToken) {
      return applyCookies(
        NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE }),
      );
    }

    const fingerprint = deriveSessionFingerprint(accessToken);
    const { data: marked, error: markError } = await supabase.rpc(
      "mark_session_two_factor_verified",
      { p_session_fingerprint: fingerprint },
    );
    if (markError || marked !== true) {
      return applyCookies(
        NextResponse.json({ error: "generic" }, { status: 500, headers: NO_STORE }),
      );
    }

    return applyCookies(NextResponse.json({ ok: true }, { headers: NO_STORE }));
  } catch {
    return NextResponse.json({ error: "generic" }, { status: 500, headers: NO_STORE });
  }
}
