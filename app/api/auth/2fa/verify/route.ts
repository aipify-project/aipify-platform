import { NextResponse } from "next/server";
import {
  decryptTotpSecret,
  deriveSessionFingerprint,
  verifyTotpCode,
} from "@/lib/auth/two-factor";
import { getClientIpHash } from "@/lib/auth/two-factor/request";
import { requireAuthenticatedUser } from "@/lib/auth/two-factor/api";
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

    const { data: encrypted, error: secretError } = await supabase.rpc(
      "_tfa_get_active_secret_encrypted",
    );
    if (secretError || !encrypted) {
      return applyCookies(
        NextResponse.json({ error: "notEnabled" }, { status: 400, headers: NO_STORE }),
      );
    }

    let secret: string;
    try {
      secret = decryptTotpSecret(String(encrypted));
    } catch {
      return applyCookies(
        NextResponse.json({ error: "configError" }, { status: 503, headers: NO_STORE }),
      );
    }

    const ipHash = await getClientIpHash();

    if (!(await verifyTotpCode(secret, code))) {
      const { data: failData } = await supabase.rpc("_tfa_record_failed_attempt", {
        p_challenge_id: challengeId,
        p_ip_hash: ipHash,
      });
      const fail = failData as { locked?: boolean; attempts?: number } | null;
      return applyCookies(
        NextResponse.json(
          {
            error: fail?.locked ? "challengeLocked" : "invalidCode",
            attempts: fail?.attempts,
          },
          { status: 400, headers: NO_STORE },
        ),
      );
    }

    const { data: completed, error: completeError } = await supabase.rpc(
      "_tfa_complete_challenge",
      {
        p_challenge_id: challengeId,
        p_method: "totp",
        p_ip_hash: ipHash,
      },
    );

    if (completeError || !completed) {
      const message = (completeError?.message ?? "").toLowerCase();
      const errCode = message.includes("locked") ? "challengeLocked" : "challengeNotFound";
      return applyCookies(
        NextResponse.json({ error: errCode }, { status: 400, headers: NO_STORE }),
      );
    }

    // Fail closed: never report ok without a durable session AAL2 mark.
    // Missing access_token previously returned ok and bounced Platform back to /verify-2fa.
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
